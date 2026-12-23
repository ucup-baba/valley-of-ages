import { G, on } from '../core/g';
import { inp } from '../core/input';
import { L, type Tx } from '../core/i18n';
import { settings } from '../core/settings';
import { save, touch } from '../core/state';
import { RIDING, TRICKS } from '../text/riding';
import { clear, h } from './dom';
import { glyph, ICON, mouse } from './icons';
import type { Hud } from './hud';

/** Four lines for whoever has just been lifted on to something large. After that, one line for each new acquaintance. */
export class RideUi {
  private el = h('div', { class: 'sheet lesson ride off' }); private t = 0; private open: string[] = []; private id = ''; private dirty = false;
  constructor(hud: Hud) {
    hud.root.append(this.el);
    on('mounted', (up: boolean, id: string) => { if (up) this.teach(id); else { this.learnt(this.wings ? 'land' : 'off'); this.t = Math.min(this.t, 0.9); } }); on('leap', () => this.learnt('leap')); on('launched', () => this.learnt('up')); on('landing', () => this.learnt('land')); on('hopped', () => this.learnt('hop')); on('trick', (id: string) => this.learnt('do.' + id));
    on('setting', (k: string) => { if (k === 'lang' || k === 'sprintToggle') this.dirty = true; }); on('device', () => { this.dirty = true; }); on('arrive', () => { this.t = 0; });
  }
  /** Whether this one flies. */ private wings = false;
  private get known(): string[] { return (save.f.riding ??= []); }
  private teach(id: string) { this.id = id; this.wings = !!G.flight?.on; if (settings.hints === 'never') return; const all = this.wings ? ['up', 'dive', 'do.' + id, 'land', 'hop'] : ['run', 'leap', 'do.' + id, 'off'], left = settings.hints === 'always' ? all : all.filter((s) => !this.known.includes(s)); if (!left.length) return; this.open = left; this.t = left.length > 1 ? 24 : 9; this.dirty = true; }
  private learnt(s: string) { if (!this.known.includes(s)) { this.known.push(s); touch(); } const e = this.el.querySelector(`[data-s="${s}"]`); if (e && !e.classList.contains('learnt')) { e.classList.add('learnt'); setTimeout(() => this.turn(), 1000); if (this.open.every((o) => this.known.includes(o))) this.t = Math.min(this.t, 2.2); } }
  /** On a small screen only the next thing to try is written out. */
  private turn() { const l = [...this.el.querySelectorAll('dl > div')], n = l.find((e) => !e.classList.contains('learnt')) ?? l[l.length - 1]; for (const e of l) e.classList.toggle('now', e === n); }
  private write() {
    this.dirty = false; const d = inp.device, g = (html: string) => h('span', { class: 'gk', html }), key = (s: string): Node[] => (s === 'run' || s === 'dive' ? [g(d === 'touch' && s === 'dive' ? `<span class="key round">${ICON.dive}</span>` : glyph('sprint', L))] : s === 'leap' || s === 'up' ? [g(d === 'touch' && s === 'up' ? `<span class="key round">${ICON.wing}</span>` : glyph('jump', L))] : s === 'off' || s === 'land' ? [g(glyph('act', L))] : s === 'hop' ? [g(d === 'touch' ? `<span class="key round">${ICON.umbrella}</span>` : glyph('guard', L))] : d === 'touch' ? [g(`<span class="key round">${ICON.stomp}</span>`)] : [g(glyph('attack', L)), ...(d === 'kb' ? [h('span', { class: 'or' }, '/'), g(mouse(0))] : [])]), say = (s: string): Tx => (s === 'run' ? (settings.sprintToggle ? RIDING.toggle : RIDING.run) : s === 'leap' ? RIDING.leap : s === 'off' ? RIDING.off : s === 'up' ? RIDING.up : s === 'dive' ? (settings.sprintToggle ? RIDING.divetoggle : RIDING.dive) : s === 'land' ? RIDING.land : s === 'hop' ? RIDING.hop : TRICKS[this.id]);
    clear(this.el).append(h('h4', {}, this.wings ? RIDING.sky : RIDING.head), h('dl', {}, ...this.open.map((s) => h('div', { class: this.known.includes(s) ? 'learnt' : '', attr: { 'data-s': s } }, h('dt', {}, ...key(s)), h('dd', {}, say(s)))))); this.turn();
  }
  update(dt: number) { if (this.t > 0) { this.t -= dt; if (this.dirty) this.write(); if (G.mounts?.rush > 0.5) this.learnt(this.wings ? 'dive' : 'run'); } this.el.classList.toggle('off', this.t <= 0 || !G.mounts?.riding); }
}
