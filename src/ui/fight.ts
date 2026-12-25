import * as THREE from 'three';
import { G, on } from '../core/g';
import { inp } from '../core/input';
import { fill, L, tx, type Tx } from '../core/i18n';
import { clamp } from '../core/math';
import { settings } from '../core/settings';
import { save, touch } from '../core/state';
import type { Foe } from '../game/foes';
import { BLOWS, COMPOSURE, LESSON, PARRIED, RUNS, SETTLED, SETTLED1 } from '../text/fight';
import { announce, clear, cue, h, pocket, svg, type Txt } from './dom';
import { glyph, ICON, mouse } from './icons';
import type { Hud } from './hud';

const P = new THREE.Vector3(), CUP = '<svg viewBox="0 0 34 30" width="34" height="30" aria-hidden="true"><g class="st" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"><path d="M12 8c-2-2 2-3.200 0-5.500M18.500 8c-2-2 2-3.200 0-5.500"/></g><path class="bg" d="M4 11h22v5.500a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z"/><path class="tea" d="M4 11h22v5.500a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z"/><path class="ln" d="M4 11h22v5.500a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8zM26 13h2.200a3.400 3.400 0 0 1 0 6.800h-2.600M3 27.500h24" fill="none" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/></svg>';
interface Tag { el: HTMLElement; bar: HTMLElement; name: HTMLElement; foe: Foe | null; hp: number; w: number }
type Step = 'attack' | 'guard' | 'dodge' | 'rise';
/** Composure in teacups, a count of blows, how much patience everybody else has left, and three lines of instruction. */
export class FightUi {
  private cups: HTMLElement; private list: HTMLElement[]; private run: HTMLElement; private num: HTMLElement; private bar: HTMLElement; private rem: HTMLElement; private tags: Tag[] = []; private arrows: HTMLElement[] = []; private layer: HTMLElement; private sting: HTMLElement; private quip: HTMLElement; private lesson: HTMLElement; private left: HTMLElement; private pips = '';
  private shown = 0; private level = -1; private best = 0; private hits = 0; private quipT = 0; private runT = 0; private lessonT = 0; private open: Step[] = []; private low = false; private dirty = true; private at = 0; private said = 5;
  constructor(private hud: Hud) {
    this.list = Array.from({ length: 5 }, () => h('span', { class: 'cup', html: CUP })); this.cups = h('div', { class: 'cups off', attr: { role: 'img' } }, ...this.list, (this.left = h('span', { class: 'left', attr: { 'aria-hidden': 'true' } })));
    this.num = h('b', {}, '0'); this.bar = h('u', {}); this.rem = h('em', {}); this.run = h('div', { class: 'run off', attr: { 'aria-hidden': 'true' } }, h('div', { class: 'rn' }, this.num, h('i', {}, BLOWS)), h('span', { class: 'rt' }, this.bar), this.rem);
    this.layer = h('div', { class: 'foelayer', attr: { 'aria-hidden': 'true' } }); this.sting = h('div', { class: 'sting', attr: { 'aria-hidden': 'true' } }); this.quip = h('div', { class: 'quip off', attr: { 'aria-hidden': 'true' } }); this.lesson = h('div', { class: 'sheet lesson off' }); hud.root.prepend(this.sting, this.layer); hud.root.append(this.cups, this.run, this.quip, this.lesson);
    for (let i = 0; i < 6; i++) { const bar = h('u', {}), name = h('b', {}), el = h('div', { class: 'foe off' }, h('span', { class: 'bang' }, '!'), name, h('span', { class: 'pat' }, bar)); this.layer.append(el); this.tags.push({ el, bar, name, foe: null, hp: 1, w: 0 }); }
    for (let i = 0; i < 3; i++) { const e = h('div', { class: 'edge off' }, svg('<svg viewBox="0 0 40 40" width="40" height="40"><path d="M20 4l13 21-13-6.500L7 25z"/></svg>'), h('b', {}, '!')); this.layer.append(e); this.arrows.push(e); }
    on('combo', (n: number) => { this.best = Math.max(this.best, n); this.hits++; if (n > 1) { this.num.textContent = String(n); this.run.classList.remove('off', 'gone'); cue(this.num, 'hit', 260); let k = 0; for (const [at] of RUNS) if (n >= at) k++; if (k !== this.level) { this.level = k; this.run.dataset.k = String(Math.min(5, k)); if (k) { clear(this.rem).append(document.createTextNode(L(RUNS[k - 1][1]))); cue(this.rem, 'in', 420); } else clear(this.rem); } } if (n >= 3) this.learnt('attack'); });
    on('comboend', () => { this.run.classList.add('gone'); this.runT = 0.9; this.level = -1; });
    on('cups', (n: number, d?: number) => { this.paint(n, d ?? 0); if (d < 0) { cue(this.cups, 'jolt', 520); this.shown = Math.max(this.shown, 6); announce(this.words(n)); } else if (d > 0) this.shown = Math.max(this.shown, 3.2); });
    on('ouch', () => cue(this.sting, 'go', 620)); on('block', () => this.learnt('guard')); on('dodge', () => this.learnt('dodge')); on('swing', (id: string) => { if (id === 'rise') this.learnt('rise'); }); on('parry', () => { this.learnt('guard'); this.quipT = 1.25; clear(this.quip).append(document.createTextNode(L(PARRIED[this.at++ % PARRIED.length]))); this.quip.classList.remove('off'); cue(this.quip, 'in', 300); });
    on('scuffle', (go: boolean, p: { era: number }, won?: boolean, f?: Foe) => { if (go) { this.best = 0; this.hits = 0; this.teach(); const k = G.foes?.here.find((o: Foe) => o.st === 'notice')?.k; if (k) announce(L(tx(`${k.name[0]}! They have noticed you.`, `${k.name[1]}! Mereka melihatmu.`))); } else { this.lessonT = Math.min(this.lessonT, 1.4); if (won && p.era >= 0) { this.shown = Math.max(this.shown, 4); hud.tally('umbrella', this.best > 2 ? ([0, 1].map((i) => fill(SETTLED[i], { n: this.best })) as unknown as Tx) : SETTLED1, 4.5); } } });
    on('setting', (k: string) => { if (k === 'lang') { this.dirty = true; for (const t of this.tags) t.foe = null; this.level = -1; } }); on('device', () => { this.dirty = true; }); this.paint(5, 0);
  }
  private words(n: number) { const v = Number.isInteger(n) ? String(n) : n.toFixed(1); return `${L(COMPOSURE)}: ${settings.lang === 'id' ? v.replace('.', ',') : v} ${L(tx('of', 'dari'))} 5`; }
  private paint(n: number, d: number) { this.list.forEach((c, i) => { const f = clamp(n - i), was = +(c.dataset.f ?? 1); c.style.setProperty('--f', String(f)); c.dataset.f = String(f); c.classList.toggle('empty', f <= 0); if (d < 0 && f < was) cue(c, 'lost', 600); if (d > 0 && f > was) cue(c, 'back', 700); }); this.cups.setAttribute('aria-label', this.words(n)); this.said = n; }
  // ------------------------------------------------------------------------------------------ what one might usefully know
  private teach() {
    if (settings.hints === 'never' || G.mounts?.on) return; const done: string[] = (save.f.brolly ??= []), n = save.stats.scuffles ?? 0, first: Step[] = ['attack', 'guard', 'dodge'], left = first.filter((s) => !done.includes(s)); if (left.length ? n > 5 && settings.hints !== 'always' : done.includes('rise')) return; this.open = left.length ? (left.length === 3 ? first : left) : ['rise']; this.lessonT = 26; this.dirty = true;
  }
  private learnt(s: Step) { const done: string[] = (save.f.brolly ??= []); if (!done.includes(s)) { done.push(s); touch(); } const e = this.lesson.querySelector(`[data-s="${s}"]`); if (e && !e.classList.contains('learnt')) { e.classList.add('learnt'); setTimeout(() => this.turn(), 1100); if (this.open.every((o) => done.includes(o))) this.lessonT = Math.min(this.lessonT, 2.2); } }
  /** On a small screen only the next thing to try is written out. */
  private turn() { const l = [...this.lesson.querySelectorAll('dl > div')], n = l.find((e) => !e.classList.contains('learnt')) ?? l[l.length - 1]; for (const e of l) e.classList.toggle('now', e === n); }
  private sheet() {
    this.dirty = false; const d = inp.device, g = (b: any) => h('span', { class: 'gk', html: glyph(b, L) }), plus = () => h('span', { class: 'pl' }, '+'), M = (i: 0 | 1) => (d === 'kb' ? [h('span', { class: 'or' }, '/'), h('span', { class: 'gk', html: mouse(i) })] : []), done: string[] = save.f.brolly ?? [];
    const keys: Record<Step, Node[]> = { attack: [g('attack'), ...M(0)], guard: [g('guard'), ...M(1)], dodge: d === 'touch' ? [g('guard'), h('span', { class: 'gk swipe', html: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M14.500 6.500L20 12l-5.500 5.500"/></svg>' })] : [g('guard'), plus(), g('jump')], rise: [g('jump')] };
    clear(this.lesson).append(h('h4', {}, LESSON.head), h('dl', {}, ...this.open.map((s) => { const e = h('div', { class: done.includes(s) ? 'learnt' : '', attr: { 'data-s': s } }, h('dt', {}, ...keys[s]), h('dd', {}, s === 'dodge' && d === 'touch' ? LESSON.flick : LESSON[s])); return e; }))); this.turn();
  }
  update(dt: number) {
    const F = G.foes, B = G.brolly; if (!F || !B) return; const busy = F.busy > 0, W = innerWidth, H = innerHeight, small = pocket(); this.hud.root.classList.toggle('brawl', busy); this.hud.root.classList.toggle('titanic', !!G.giants?.on);
    // composure
    if (busy || B.cups < 5) this.shown = Math.max(this.shown, 1.2); this.shown -= dt; this.cups.classList.toggle('off', this.shown <= 0); if (B.cups !== this.said) this.paint(B.cups, 0); const low = busy && B.cups <= 1 && B.cups > 0; if (low !== this.low) { this.low = low; this.sting.classList.toggle('low', low); }
    // how many there still are, where that is known: one floor of a clock at a time
    const T = G.climb?.trial, pips = T?.on && !T.calm && T.all ? `${T.done}/${T.all}` : ''; if (pips !== this.pips) { this.pips = pips; clear(this.left).append(...Array.from({ length: pips ? T.all : 0 }, (_, i) => h('i', { class: i < T.done ? 'gone' : '' }))); this.left.classList.toggle('off', !pips); }
    // the count
    if (B.combo > 1) this.bar.style.transform = `scaleX(${clamp(B.comboT / 2.8).toFixed(3)})`; if (this.runT > 0 && (this.runT -= dt) <= 0 && B.combo < 2) this.run.classList.add('off');
    // the lesson
    if (this.lessonT > 0) { if (!busy) this.lessonT -= dt * 2; else this.lessonT -= dt; if (this.dirty) this.sheet(); } this.lesson.classList.toggle('off', this.lessonT <= 0);
    if (this.quipT > 0) { this.quipT -= dt; if (this.quipT <= 0) this.quip.classList.add('off'); const p = G.player.pos; P.set(p.x, p.y + 2.35, p.z).project(G.r.camera); this.quip.style.transform = `translate(${((P.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((0.5 - P.y * 0.5) * H).toFixed(1)}px)`; }
    // everybody else
    let n = 0, a = 0; if (busy || this.tags[0].foe) for (const f of F.here as Foe[]) {
      if ((f as any).part) continue; const tell = f.st === 'wind' || f.st === 'strike', note = f.st === 'notice'; if (!(f.solid || note) || !(f.keen || note)) continue; f.head(P); P.y += 0.32 * f.s + (f.boss ? 0.25 : 0.1); P.project(G.r.camera); const seen = P.z < 1 && Math.abs(P.x) < 0.97 && Math.abs(P.y) < 0.95, x = (P.x * 0.5 + 0.5) * W, y = (0.5 - P.y * 0.5) * H;
      if (seen && n < this.tags.length && (note || f.boss || f.hp < f.max || f === B.target)) { const t = this.tags[n++]; if (t.foe !== f) { t.foe = f; t.name.textContent = f.boss ? L(f.k.boss) : ''; t.el.classList.toggle('boss', !!f.boss); t.w = f.boss ? (small ? 96 : 128) : 44; t.bar.style.transition = 'none'; t.hp = -1; } const q = clamp(f.hp / f.max); if (q !== t.hp) { t.hp = q; t.bar.style.transform = `scaleX(${q.toFixed(3)})`; void t.bar.offsetWidth; t.bar.style.transition = ''; } t.el.classList.toggle('mark', f === B.target); t.el.classList.toggle('note', note); t.el.classList.toggle('tell', tell); t.el.classList.remove('off'); t.el.style.transform = `translate(${x.toFixed(1)}px, ${clamp(y, f.boss ? 34 : 14, H - 20).toFixed(1)}px)`; }
      else if (!seen && tell && a < this.arrows.length) { const e = this.arrows[a++], c = G.r.camera.matrixWorld.elements, dx = f.pos.x - G.player.pos.x, dz = f.pos.z - G.player.pos.z, l = Math.hypot(dx, dz) || 1, rx = (dx * c[0] + dz * c[2]) / l, rz = -(dx * c[8] + dz * c[10]) / l, an = Math.atan2(rx, rz), m = small ? 58 : 84; e.classList.remove('off'); e.style.transform = `translate(${(W / 2 + clamp(Math.sin(an) * W * 0.62, -W / 2 + m, W / 2 - m)).toFixed(1)}px, ${(H / 2 - clamp(Math.cos(an) * H * 0.62, -H / 2 + m, H / 2 - m)).toFixed(1)}px) rotate(${an.toFixed(3)}rad)`; }
    }
    for (let i = n; i < this.tags.length; i++) if (this.tags[i].foe) { this.tags[i].foe = null; this.tags[i].el.classList.add('off'); } for (let i = a; i < this.arrows.length; i++) this.arrows[i].classList.add('off');
  }
}
 void (ICON as unknown); export type { Txt };
