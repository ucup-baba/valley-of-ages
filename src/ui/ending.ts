import { emit } from '../core/g';
import { inp } from '../core/input';
import { L, numberFmt, tx, type Tx } from '../core/i18n';
import { save } from '../core/state';
import { settings } from '../core/settings';
import { END } from '../text/ending';
import { LOOSE, SIGHTS } from '../text/lines';
import { SEA } from '../text/sea';
import { announce, clear, h, svg, ui } from './dom';
import { crystalSvg } from './icons';
import { enter, leave } from './nav';
import { credits } from './credits';

/** One daisy, from the lawn, in a glass. */
export const DAISY = `<svg class="daisy" viewBox="0 0 120 170" width="120" height="170" aria-hidden="true" fill="none" stroke="#f3f4ee" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"><path class="st" pathLength="1" d="M60 56C62 84 57 108 60 146"/><path class="st" pathLength="1" d="M59 112C48 108 41 99 40 88 50 91 57 99 59 112zM60 124c9-3 15-10 16-19-9 2-14 9-16 19z"/>${Array.from({ length: 14 }, (_, i) => `<path class="pt" pathLength="1" style="--i:${i}" d="M60 44C55.500 34 55.500 24 60 17c4.500 7 4.500 17 0 27z" transform="rotate(${i * 25.714} 60 46)" fill="rgba(243,244,238,.16)"/>`).join('')}<circle cx="60" cy="46" r="7.500" fill="#dcae4d" stroke="#f7e09a"/><path d="M44 118l3.500 40h25l3.500-40" opacity=".75"/><path d="M45 128c10 3 20-3 30 0" opacity=".5"/></svg>`;
/** One minute, with its wings out. */
export const MINUTE = `<svg class="daisy" viewBox="0 0 230 150" width="230" height="150" aria-hidden="true" fill="none" stroke="#f3f4ee" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"><circle class="st" pathLength="1" cx="115" cy="84" r="34"/><circle class="st" pathLength="1" cx="115" cy="84" r="28.500" stroke="#f0cf7a"/><path class="st" pathLength="1" d="M110 50v-6h10v6M115 44a7 7 0 1 1 .100 0"/><path class="st" pathLength="1" d="M115 84V63M115 84l12 9" stroke="#f7e09a" stroke-width="2.200"/>${Array.from({ length: 12 }, (_, i) => `<path d="M115 58.500v${i % 3 ? 2.5 : 5}" transform="rotate(${i * 30} 115 84)" opacity=".8"/>`).join('')}${[0, 1].map((s) => `<g transform="${s ? 'translate(230 0) scale(-1 1)' : ''}">${[[-12, 62], [6, 58], [24, 50], [42, 38]].map(([a, l], i) => `<path class="pt" pathLength="1" style="--i:${i * 2 + s}" d="M82 78C${82 - l * 0.45} ${78 - 13} ${82 - l * 0.9} ${78 - 9} ${82 - l} 78C${82 - l * 0.85} ${78 + 5} ${82 - l * 0.4} ${78 + 6} 82 78z" transform="rotate(${38 - a} 82 78)" fill="rgba(243,244,238,.16)"/>`).join('')}</g>`).join('')}</svg>`;
const THE_END = tx('The end', 'Tamat'), ON = tx('How it went on', 'Kelanjutan ceritanya');
/** The end, as paper: a sentence at a time, then the figures. */
export class EndUi {
  el: HTMLElement; private p: HTMLElement; private skip: HTMLElement; shown = false; private sheet: HTMLElement | null = null; private done: () => void = null;
  constructor() { this.p = h('p', {}); this.skip = h('button', { class: 'skip on', click: () => this.done?.() }, tx('Skip', 'Lewati'), h('kbd', { class: 'key' }, 'Esc')); this.el = h('section', { class: 'end on', on: { click: (e: Event) => { if (!(e.target as HTMLElement).closest('button, .sheet')) inp.tap('act'); } }, attr: { 'aria-label': THE_END } }, this.p, this.skip); }
  open(done: () => void, more = false) { this.done = done; this.el.setAttribute('aria-label', L(more ? ON : THE_END)); ui().append(this.el); this.skip.hidden = false; this.shown = false; enter(this.el, () => done(), { focus: null, free: true, pass: true }); }
  line(t: Tx | null, mark?: 'daisy' | 'minute') { this.shown = !!t; this.p.classList.remove('in'); if (!t) return; clear(this.p); if (mark) this.p.append(svg(mark === 'daisy' ? DAISY : MINUTE)); const bare = (q: string) => q.replace(/\*/g, ''), s = L(t); for (const [i, w] of s.split(' ').entries()) this.p.append(h('span', { class: w.includes('*') ? 'w loud' : 'w', style: { '--i': String(i) } }, bare(w)), ' '); if (settings.both) this.p.append(h('small', {}, bare(t[settings.lang === 'id' ? 0 : 1]))); void this.p.offsetWidth; this.p.classList.add('in'); announce(bare(s)); }
  stats(go: () => void) {
    this.line(null); clear(this.p); this.skip.hidden = true; const s = save.stats, S = END.stats, m = (v: number): Tx => (v >= 1000 ? [`${numberFmt(+(v / 1000).toFixed(1))} km`, `${(v / 1000).toFixed(1).replace('.', ',')} km`] : [`${Math.round(v)} m`, `${Math.round(v)} m`]), mins = Math.max(1, Math.round(s.time / 60)), time: Tx = mins < 60 ? [`${mins} min`, `${mins} menit`] : [`${Math.floor(mins / 60)} h ${mins % 60} min`, `${Math.floor(mins / 60)} jam ${mins % 60} menit`];
    const row = (k: string, v: Tx | string) => h('div', {}, h('dt', {}, S[k]), h('dd', {}, v));
    this.sheet = h('div', { class: 'sheet stats on', attr: { role: 'dialog', 'aria-label': S.head } }, h('div', { html: crystalSvg(save.shards, 60) }), h('h2', {}, S.head), h('dl', {}, row('time', time), row('trips', String(s.trips)), row('walked', m(s.walked)), row('flown', m(s.flown)), row('swum', m(s.swum)), s.rode > 5 ? row('rode', m(s.rode)) : null, save.f.sea?.length ? row('sea', `${save.f.sea.length} / ${SEA.length}`) : null, row('jumps', String(s.jumps)), row('sights', `${save.seen.length} / ${SIGHTS.length}`), row('loose', `${(save.f.loose ?? []).length} / ${LOOSE.length}`), row('causes', String(save.causes.length)), s.scuffles ? row('scuffles', String(s.scuffles)) : null, s.best > 2 ? row('best', String(s.best)) : null),
      h('div', { class: 'row' }, h('button', { class: 'btn', click: () => { emit('ui', 'ok'); go(); } }, tx('Go on exploring', 'Lanjut menjelajah')), h('button', { class: 'btn quiet', click: () => { emit('ui', 'ok'); credits(); } }, tx('Credits', 'Kredit')))); this.el.append(this.sheet); leave(this.el); enter(this.sheet, () => go());
  }
  close() { if (this.sheet) { leave(this.sheet); this.sheet.remove(); this.sheet = null; } leave(this.el); this.el.remove(); }
}
