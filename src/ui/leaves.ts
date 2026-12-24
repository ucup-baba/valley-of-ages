import { emit } from '../core/g';
import { tx } from '../core/i18n';
import { clamp, lerp } from '../core/math';
import { settings } from '../core/settings';
import { clear, cue, h, svg } from './dom';
import { ICON } from './icons';

export type Spread = [HTMLElement, HTMLElement];
interface Host { /** What lies before (-1) or after (1) spread i, if anything does. */ step: (i: number, d: number) => number | null; spread: (i: number) => Spread; /** Spread i is lying open now, or will be as soon as the leaf is down. */ turned: (i: number) => void }
/** A book lying open. The leaves turn by themselves, or along with a finger. */
export class Leaves {
  readonly left = h('div', { class: 'pg pl' }); readonly right = h('div', { class: 'pg pr' }); readonly el: HTMLElement; at = 0; private ears: HTMLButtonElement[];
  private live: { leaf: HTMLElement; front: HTMLElement; back: HTMLElement; fwd: boolean; new: Spread; old: Element | null; k: number } | null = null; private drag: { id: number; x: number; y: number; lx: number; t: number; v: number; on: boolean; fwd: boolean; to: number } | null = null; private slid = 0;
  constructor(private host: Host) {
    const ear = (d: number) => h<HTMLButtonElement>('button', { class: 'ear ' + (d < 0 ? 'back' : 'on1'), attr: { tabindex: -1, 'aria-label': d < 0 ? tx('Page back', 'Halaman sebelumnya') : tx('Page on', 'Halaman berikutnya') }, click: () => this.turn(d) }, svg(d < 0 ? ICON.back : ICON.next)); this.ears = [ear(-1), ear(1)];
    this.el = h('div', { class: 'book' }, this.left, this.right, h('div', { class: 'spine' }), ...this.ears); const el = this.el;
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || this.drag || (e.target as HTMLElement).closest('.slide')) return; this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, t: performance.now(), v: 0, on: false, fwd: true, to: 0 }; });
    el.addEventListener('pointermove', (e) => {
      const d = this.drag; if (d?.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = e.clientY - d.y, now = performance.now(); if (now > d.t) d.v = lerp(d.v, (e.clientX - d.lx) / (now - d.t), 0.6); d.lx = e.clientX; d.t = now;
      if (!d.on) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy) * 1.25) return; const i = this.host.step(this.at, dx < 0 ? 1 : -1); if (i == null) return; d.on = true; d.to = i; d.fwd = dx < 0; d.x = e.clientX; try { el.setPointerCapture(e.pointerId); } catch { /* already lifted */ } if (!this.one && !settings.reduceMotion) this.lift(i); return; }
      if (this.live) this.pose(clamp((d.fwd ? -dx : dx) / (el.clientWidth * 0.6)));
    });
    const up = (e: PointerEvent, ok: boolean) => { const d = this.drag; if (d?.id !== e.pointerId) return; this.drag = null; if (!d.on) return; this.slid = performance.now(); const s = d.fwd ? -1 : 1, v = d.v * s, i = d.to; if (!this.live) { if (ok && ((e.clientX - d.x) * s > 26 || v > 0.3)) this.go(i); return; } const go = ok && (v > 0.35 || (this.live.k > 0.3 && v > -0.2)); if (go) this.tell(i); this.run(go ? 1 : 0, 380, () => this.settle(go)); };
    el.addEventListener('pointerup', (e) => up(e, true)); el.addEventListener('pointercancel', (e) => up(e, false)); el.addEventListener('click', (e) => { if (performance.now() - this.slid < 60) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  /** An unseen page of the right size, for trying things on. */
  trial() { const t = h('div', { class: 'pg pl trial' }); this.el.append(t); return t; }
  /** Only one page at a time is showing: a narrow window. */
  get one() { return getComputedStyle(this.right).position === 'static'; }
  private marks() { this.ears.forEach((e, i) => { e.disabled = this.host.step(this.at, i ? 1 : -1) == null; }); }
  private tell(i: number) { this.at = i; this.marks(); emit('ui', 'page'); this.host.turned(i); }
  /** Opens the book at once at spread i. */
  show(i = this.at) { this.drop(); this.at = i; const [a, b] = this.host.spread(this.at); clear(this.left).append(a); clear(this.right).append(b); this.marks(); }
  /** One leaf on, or back. */
  turn(d: number) { const i = this.host.step(this.at, d); if (i != null) this.go(i); }
  /** Turns to spread i, however far off it is. */
  go(i: number) { if (i === this.at) return; if (this.one || settings.reduceMotion) { this.at = i; this.show(i); this.tell(i); cue(this.el, 'swap', 320); return; } this.lift(i); this.tell(i); this.run(1, 620, () => this.settle(true)); }
  private drop() { if (this.live) { this.live.leaf.remove(); this.live = null; } }
  /** Takes hold of a leaf. It carries the old page on one side and the new one on the other; the next page already lies underneath. */
  private lift(i: number) {
    if (this.live) this.settle(true); const fwd = i > this.at, a0 = this.left.firstElementChild, b0 = this.right.firstElementChild, front = h('div', { class: 'pg pr' }), back = h('div', { class: 'pg pl' }), leaf = h('div', { class: 'leaf' }, front, back), s = this.host.spread(i), [a, b] = s;
    if (fwd) { if (b0) front.append(b0); back.append(a); clear(this.right).append(b); } else { if (a0) back.append(a0); front.append(b); clear(this.left).append(a); } this.el.append(leaf); this.live = { leaf, front, back, fwd, new: s, old: fwd ? b0 : a0, k: 0 }; this.pose(0);
  }
  private pose(k: number) { const v = this.live; v.k = k; const t = v.fwd ? k : 1 - k; v.leaf.style.transform = `rotateY(${(-180 * t).toFixed(2)}deg)`; const s = Math.sin(Math.PI * t); v.front.style.filter = `brightness(${(1 - 0.2 * s).toFixed(3)})`; v.back.style.filter = `brightness(${(1 - 0.14 * s).toFixed(3)})`; }
  private run(to: number, ms: number, done: () => void) { const v = this.live, k0 = v.k, t0 = performance.now(), D = Math.max(120, ms * Math.abs(to - k0)), soft = k0 > 0; const f = () => { if (this.live !== v) return; const q = clamp((performance.now() - t0) / D), e = soft ? 1 - (1 - q) ** 3 : q < 0.5 ? 4 * q * q * q : 1 - (2 - 2 * q) ** 3 / 2; this.pose(lerp(k0, to, e)); if (q < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }
  private settle(ok: boolean) { const v = this.live; if (!v) return; this.live = null; const box = v.fwd ? (ok ? this.left : this.right) : ok ? this.right : this.left, put = ok ? v.new[v.fwd ? 0 : 1] : v.old; clear(box); if (put) box.append(put); v.leaf.remove(); }
}
/** Deals blocks out over as many pages as they need. Each group begins a page of its own, and every page remembers its group; a heading never stays behind alone at the foot. `box` is where they are tried on. */
export function deal(groups: HTMLElement[][], box: HTMLElement, cls = 'pgc'): HTMLElement[] {
  const out: HTMLElement[] = []; let i = -1; const page = () => { const p = h('div', { class: cls, attr: { 'data-g': String(i) } }); out.push(p); clear(box).append(p); return p; };
  for (const g of groups) { i++; let p = page(), n = 0; for (const e of g) { p.append(e); if (n && p.scrollHeight > p.clientHeight + 1) { const take = [e]; let q = e.previousElementSibling as HTMLElement; while (q && /^H\d$/.test(q.tagName)) { take.unshift(q); q = q.previousElementSibling as HTMLElement; } if (q) { p = page(); p.append(...take); n = take.length; continue; } } n++; } } clear(box); return out;
}
/** Breaks a page that is too full into as many as it takes; lists are broken between their entries. */
export function flow(p: HTMLElement, box: HTMLElement): HTMLElement[] {
  const full = (e: HTMLElement) => e.scrollHeight > e.clientHeight + 1; clear(box).append(p); if (!full(p)) { clear(box); return [p]; }
  const LISTS = '.les,.folk,.czs,.prints,.did', bits: [HTMLElement, HTMLElement | null][] = []; for (const c of [...p.children] as HTMLElement[]) if (c.matches(LISTS)) for (const k of [...c.children] as HTMLElement[]) bits.push([k, c]); else bits.push([c, null]);
  const out: HTMLElement[] = []; let q: HTMLElement, src: HTMLElement | null, into: HTMLElement; const fresh = () => { q = p.cloneNode(false) as HTMLElement; out.push(q); clear(box).append(q); src = null; }, lay = ([e, l]: [HTMLElement, HTMLElement | null]) => { if (!l) { q.append(e); src = null; return; } if (l !== src) { into = l.cloneNode(false) as HTMLElement; q.append(into); src = l; } into.append(e); };
  fresh(); let head: [HTMLElement, HTMLElement | null] | null = null, n = 0; for (const b of bits) { lay(b); if (full(q) && n) { const w = b[1] ? into : null; b[0].remove(); if (w && !w.children.length) w.remove(); if (head && n === 1) { /* a heading waits for whatever it is the heading of */ lay(b); n++; head = null; continue; } fresh(); lay(b); n = 0; } n++; head = b[0].matches('.ph') ? b : null; } clear(box); return out;
}
