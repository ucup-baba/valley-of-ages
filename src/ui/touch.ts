import { G, on } from '../core/g';
import { inp } from '../core/input';
import { tx } from '../core/i18n';
import { settings } from '../core/settings';
import { current } from '../game/interact';
import { h, svg, ui } from './dom';
import { ICON } from './icons';
import { busy } from './nav';

const R = 58;
/** Two thumbs. The left one walks from wherever it lands; the right one looks about; three buttons sit where the right thumb already is, and two more when there is an argument. */
export class Touch {
  el: HTMLElement; private pad: HTMLElement; private knob: HTMLElement; private act: HTMLElement; private run: HTMLElement; private jump: HTMLElement; private hit: HTMLElement; private guard: HTMLElement; private walk: { id: number; x: number; y: number } | null = null; private looks = new Map<number, { x: number; y: number }>(); private pinch = 0; private shown = false; private shape = ''; private up = false;
  constructor() {
    this.knob = h('i', {}); this.pad = h('div', { class: 'stick' }, this.knob); const B = (c: string, icon: string, label: any) => h('div', { class: 'tb on ' + c, attr: { 'aria-hidden': 'true', title: label } }, svg(icon));
    this.jump = B('tj', ICON.jump, tx('Jump', 'Lompat')); this.run = B('tr', ICON.sprint, tx('Run', 'Lari')); this.act = B('ta', ICON.hand, tx('Act', 'Aksi')); this.hit = B('th', ICON.swing, tx('Swing', 'Ayun')); this.guard = B('tg', ICON.shield, tx('Guard', 'Berlindung')); this.hit.hidden = this.guard.hidden = true; this.el = h('div', { class: 'touchpad away on', attr: { 'aria-hidden': 'true' } }, this.pad, this.act, this.guard, this.hit, this.run, this.jump); ui().prepend(this.el);
    const el = this.el, down = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('.tb')) return; inp.use(e.pointerType === 'touch' ? 'touch' : 'kb'); if (e.pointerType !== 'touch') return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* already lifted */ }
      if (!this.walk && e.clientX < innerWidth * 0.46 && e.clientY > innerHeight * 0.3) { this.walk = { id: e.pointerId, x: Math.max(R + 14, e.clientX), y: Math.min(innerHeight - R - 14, e.clientY) }; this.pad.style.transform = `translate(${this.walk.x}px, ${this.walk.y}px)`; this.pad.classList.add('live'); this.move(e.clientX, e.clientY); } else { this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.pinch = this.span(); } };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', (e) => { if (e.pointerId === this.walk?.id) { this.move(e.clientX, e.clientY); return; } const q = this.looks.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; if (this.looks.size > 1) { const s = this.span(); inp.zoom += (this.pinch - s) * 0.006; this.pinch = s; } else { inp.lookX += dx * 0.0068; inp.lookY += dy * 0.0052; } });
    const up = (e: PointerEvent) => { if (e.pointerId === this.walk?.id) this.drop(); this.looks.delete(e.pointerId); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up); el.addEventListener('contextmenu', (e) => e.preventDefault());
    const hold = (b: HTMLElement, d: () => void, u: () => void) => { let id = -1; b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (e.pointerType === 'touch') inp.use('touch'); id = e.pointerId; try { b.setPointerCapture(id); } catch { /* already lifted */ } b.classList.add('down'); d(); }); const f = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; b.classList.remove('down'); u(); }; b.addEventListener('pointerup', f); b.addEventListener('pointercancel', f); b.addEventListener('lostpointercapture', f); };
    hold(this.jump, () => inp.setTouch('jump', true), () => inp.setTouch('jump', false)); hold(this.run, () => inp.setTouch('sprint', true), () => inp.setTouch('sprint', false)); hold(this.act, () => inp.tap('act'), () => { /* a press is enough */ }); hold(this.hit, () => inp.tap('attack'), () => { /* likewise */ });
    // hold to hide behind the umbrella; flick it to one side to roll that way
    let from: { id: number; x: number; y: number } | null = null; this.guard.addEventListener('pointerdown', (e) => { from = { id: e.pointerId, x: e.clientX, y: e.clientY }; }); this.guard.addEventListener('pointermove', (e) => { if (e.pointerId !== from?.id) return; const dx = e.clientX - from.x, dy = e.clientY - from.y, l = Math.hypot(dx, dy); if (l > 30) { from = null; inp.flick(dx / l, -dy / l); } }); hold(this.guard, () => inp.setTouch('guard', true), () => { from = null; inp.setTouch('guard', false); }); on('layer', () => this.free()); addEventListener('blur', () => this.free());
  }
  private span() { const l = [...this.looks.values()]; return l.length > 1 ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0; }
  private move(x: number, y: number) { let dx = x - this.walk.x, dy = y - this.walk.y; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } this.knob.style.transform = `translate(${dx}px, ${dy}px)`; const k = Math.min(1, d / R), q = k < 0.14 ? 0 : (k - 0.14) / 0.86; inp.touch.x = d ? (dx / Math.min(d, R)) * q : 0; inp.touch.y = d ? (-dy / Math.min(d, R)) * q : 0; }
  private drop() { this.walk = null; inp.touch.x = inp.touch.y = 0; this.pad.classList.remove('live'); this.knob.style.transform = ''; }
  /** Lets go of everything: a menu has opened, or the finger has left the page. */
  free() { this.drop(); this.looks.clear(); inp.setTouch('jump', false); inp.setTouch('sprint', false); inp.setTouch('guard', false); for (const b of [this.jump, this.run, this.act, this.hit, this.guard]) b.classList.remove('down'); }
  update() {
    const v = inp.device === 'touch' && G.mode === 'play' && !busy() && !G.talk.active; if (v !== this.shown) { this.shown = v; this.el.classList.toggle('away', !v); if (!v) this.free(); } if (!v) return;
    this.act.classList.toggle('off', !current); this.run.classList.toggle('lit', !!G.player.running && settings.sprintToggle); const s = G.player.state, k = G.flight?.riding ? 'wing' : s === 'glide' || s === 'boat' ? 'umb' : s === 'air' || s === 'swim' ? 'open' : ''; if (k !== this.shape) { const w = k === 'wing', was = this.shape === 'wing'; this.shape = k; this.jump.dataset.k = k; if (w !== was) { this.jump.innerHTML = w ? ICON.wing : ICON.jump; this.run.innerHTML = w ? ICON.dive : ICON.sprint; this.guard.innerHTML = w ? ICON.umbrella : ICON.shield; } } const up = !!G.mounts?.riding, fight = !!G.foes?.near && !up, hit = fight || up; if (this.hit.hidden === hit) { this.hit.hidden = !hit; this.el.classList.toggle('brawl', hit); } const gd = fight || !!G.flight?.aloft; if (this.guard.hidden === gd) { this.guard.hidden = !gd; if (!gd) { inp.setTouch('guard', false); this.guard.classList.remove('down'); } } if (up !== this.up) { this.up = up; this.hit.innerHTML = up ? ICON.stomp : ICON.swing; }
  }
}
