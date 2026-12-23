import { emit, G, on } from '../core/g';
import { inp } from '../core/input';
import { L, tx } from '../core/i18n';
import { clamp, damp } from '../core/math';
import { ERAS, yearAt } from '../world/eras';
import { h, pocket, ui } from './dom';
import { emblem, ENAMEL } from './icons';
import { enter, leave } from './nav';

const arc = (x: number) => (x - 2.5) ** 2 * (pocket() ? 0.8 : innerWidth < 700 ? 1.7 : innerHeight <= 720 && innerWidth >= 860 ? 1.1 : 3);
/** Curved brass: six emblems, a red ring, eight drums, two buttons and the lever. */
export class Panel {
  el: HTMLElement; private ring: HTMLElement; private dial: HTMLElement; private ems: HTMLButtonElement[] = []; private drums: { el: HTMLElement; s: HTMLElement; p: number }[] = []; private bc: HTMLElement; private knob: HTMLElement; private slot: HTMLElement; private out: HTMLButtonElement; private tip: HTMLElement; private opened = 0; private nums: HTMLElement; private last = ''; private size = 0; private at: number[][] = [];
  constructor() {
    const T = G.travel; this.ring = h('span', { class: 'needle', attr: { 'aria-hidden': 'true' } });
    this.dial = h('div', { class: 'dial', attr: { role: 'group', 'aria-label': tx('Ages', 'Zaman') } }, ERAS.map((e, i) => { const b = h<HTMLButtonElement>('button', { class: 'em', style: { '--e': ENAMEL[i][0] }, click: () => T.go(i) }, h('span', { class: 'disc', html: emblem(i) }), h('b', {}, e.name), h('small', { class: 'y' }, e.label), h('span', { class: 'lock', attr: { 'aria-hidden': 'true' } }, '×')); this.ems.push(b); return b; }), this.ring);
    this.nums = h('div', { class: 'drums', attr: { role: 'img' } }, Array.from({ length: 8 }, () => { const s = h('i', {}, '0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0'), el = h('span', { class: 'drum' }, s); this.drums.push({ el, s, p: 0 }); return el; }), (this.bc = h('b', {})));
    const hold = (dir: number, label: any, cls: string) => { const b = h('button', { class: 'holdb ' + cls, on: { pointerdown: (e: PointerEvent) => { b.setPointerCapture(e.pointerId); T.hold = dir; b.classList.add('down'); }, keydown: (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'Enter') { T.hold = dir; b.classList.add('down'); } } } }, dir < 0 ? h('i', { class: 'ar', attr: { 'aria-hidden': 'true' } }, '◀') : null, h('span', {}, label), dir > 0 ? h('i', { class: 'ar', attr: { 'aria-hidden': 'true' } }, '▶') : null); const up = () => { if (T.hold === dir) T.hold = 0; b.classList.remove('down'); }; for (const k of ['pointerup', 'pointercancel', 'keyup', 'blur']) b.addEventListener(k, up); return b; };
    this.knob = h('span', { class: 'knob' }); this.slot = h('div', { class: 'slot', attr: { role: 'slider', tabindex: 0, 'aria-label': tx('Lever: past to the left, future to the right', 'Tuas: kiri ke masa lalu, kanan ke masa depan'), 'aria-valuemin': -100, 'aria-valuemax': 100, 'aria-valuenow': 0 } }, this.knob);
    const at = (e: PointerEvent) => { const r = this.slot.getBoundingClientRect(); T.drag = clamp((e.clientX - r.x - r.width / 2) / (r.width / 2 - 20), -1, 1); }; this.slot.addEventListener('pointerdown', (e) => { this.slot.setPointerCapture(e.pointerId); at(e); }); this.slot.addEventListener('pointermove', (e) => { if (T.drag != null && this.slot.hasPointerCapture(e.pointerId)) at(e); }); for (const k of ['pointerup', 'pointercancel']) this.slot.addEventListener(k, () => (T.drag = null));
    let nt = 0; (this.slot as any)._nudge = (d: number) => { T.drag = d; clearTimeout(nt); nt = window.setTimeout(() => (T.drag = null), 260); };
    this.out = h<HTMLButtonElement>('button', { class: 'btn stepout', click: () => T.leave() }, tx('Step out', 'Turun')); this.tip = h('span', { class: 'tip' });
    this.el = h('section', { class: 'panel gone', attr: { 'aria-label': tx('The machine', 'Mesin waktu') } }, this.dial, h('div', { class: 'works' }, hold(-1, tx('Past', 'Lampau'), 'past'), this.nums, hold(1, tx('Future', 'Depan'), 'fut'), this.tip, h('div', { class: 'leverbox' }, this.slot), this.out)); ui().append(this.el);
    on('board', () => this.show()); on('unboard', () => { this.el.classList.add('gone'); leave(this.el); }); on('btn', (b: string, e?: Event) => { if (b === 'act' && e && T.open && G.real - this.opened > 0.5 && !(document.activeElement as any)?.closest?.('.em')) T.leave(); });
    on('arrive', () => { this.state(); if (inp.device !== 'touch') this.out.focus({ preventScroll: true }); }); on('depart', () => this.state()); on('setting', () => { this.last = ''; });
  }
  private show() { this.opened = G.real; this.state(); this.size = 0; this.el.classList.remove('gone'); const i = G.era, f = this.ems[i === 5 ? 2 : i + 1 > 4 ? i - 1 : i + 1]; enter(this.el, () => { if (G.real - this.opened > 0.3) G.travel.leave(); }, { focus: G.travel.powered ? f : this.out, free: true }); emit('panel'); }
  private state() { const T = G.travel, mv = T.moving; this.ems.forEach((b, i) => { const ok = (T.powered || i === G.era) && (i < 5 || T.whole); b.setAttribute('aria-disabled', String(!ok)); b.setAttribute('aria-current', String(!mv && i === G.era)); }); this.out.disabled = mv; }
  update(dt: number) {
    const T = G.travel; if (!T.open) return; const s = T.s, w = innerWidth * 1e4 + innerHeight; if (w !== this.size) { this.size = w; const half = this.ring.offsetWidth / 2; this.at = this.ems.map((b) => { const d = b.firstElementChild as HTMLElement; return [b.offsetLeft + d.offsetLeft + d.offsetWidth / 2 - half, b.offsetTop + d.offsetTop + d.offsetHeight / 2 - half]; }); } const i0 = Math.min(4, Math.floor(s)), f = s - i0, A = this.at[i0], B = this.at[i0 + 1]; this.ring.style.transform = `translate(${(A[0] + (B[0] - A[0]) * f).toFixed(1)}px, ${(A[1] + arc(s)).toFixed(1)}px)`; this.ems.forEach((b, i) => b.style.setProperty('--dy', arc(i) + 'px'));
    this.knob.style.transform = `translateX(${(T.lever * (this.slot.clientWidth / 2 - 20)).toFixed(1)}px)`; this.slot.setAttribute('aria-valuenow', String(Math.round(T.lever * 100)));
    const y = yearAt(s), n = String(Math.abs(y)).padStart(8, '0'), lead = 8 - String(Math.abs(y)).length, hgt = this.drums[0].el.clientHeight; for (const [i, d] of this.drums.entries()) { const t = +n[i]; let e = t - d.p; if (e > 5) e -= 10; if (e < -5) e += 10; d.p = (d.p + e * (1 - Math.exp(-(T.moving ? 20 : 11) * dt)) + 10) % 10; if (Math.abs(e) < 0.002) d.p = t; d.s.style.transform = `translateY(${(-d.p * hgt).toFixed(1)}px)`; d.el.classList.toggle('lead', i < lead); }
    const l = L(y < 0 ? ['BC', 'SM'] : ['AD', 'M']); if (this.bc.textContent !== l) this.bc.textContent = l; const lab = `${Math.abs(y)} ${l}`; if (!T.moving && lab !== this.last) { this.last = lab; this.nums.setAttribute('aria-label', lab); }
    const t = !T.powered ? L(['The crystal is empty. It will want at least one piece before it goes anywhere.', 'Kristalnya kosong. Ia butuh paling sedikit satu pecahan sebelum mau berangkat.']) : inp.device === 'kb' ? L(['A and D work the lever. An emblem goes straight there.', 'A dan D menggerakkan tuas. Emblem langsung menuju zamannya.']) : L(['Push the lever, or choose an emblem.', 'Dorong tuasnya, atau pilih sebuah emblem.']); if (this.tip.textContent !== t) this.tip.textContent = t; void damp;
  }
}
