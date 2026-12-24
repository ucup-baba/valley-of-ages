import * as THREE from 'three';
import { G, on } from '../core/g';
import { inp } from '../core/input';
import { L, tx } from '../core/i18n';
import { clamp } from '../core/math';
import { SIGNS, type Sign } from '../game/signs';
import { announce, clear, cue, h, svg } from './dom';
import { cardBottom } from './cards';
import { onScreen, type Hud } from './hud';
import { ICON } from './icons';

const T = new THREE.Vector3(), pic = (s: Sign) => svg((ICON as Record<string, string>)[s.icon]);
/** Works for a second finger, too, while the first one is walking. */
const press = (b: HTMLElement, f: () => void) => { let t = 0; const go = () => { if (performance.now() - t < 400) return; t = performance.now(); f(); (document.activeElement as HTMLElement)?.blur?.(); }; b.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; e.preventDefault(); e.stopPropagation(); inp.use('touch'); go(); }); b.addEventListener('click', go); };
interface Balloon { el: HTMLElement; was: Sign | null; w: number }
interface Pin { el: HTMLElement; txt: HTMLElement; tip: HTMLElement; was: Sign | null; n: number; w: number }

/** What the two of them are telling each other: balloons over heads, pins on whatever has been pointed at, and the list to choose from. */
export class SignsUi {
  btn: HTMLElement; private list: HTMLElement; private chips: HTMLElement[]; private balloons: Balloon[]; private pins: Pin[]; private at = 0; private shown = false; private live = false; private key: HTMLElement;
  constructor(private hud: Hud, corner: HTMLElement) {
    const S = G.signs; this.key = h('span', { class: 'gl', attr: { 'aria-hidden': 'true' } }); this.btn = h('button', { class: 'cbtn sbtn on', attr: { 'aria-label': tx('Make a sign to your friend', 'Beri isyarat ke temanmu'), 'aria-expanded': 'false' } }, svg(ICON.sign), this.key); this.btn.hidden = true; corner.append(this.btn); press(this.btn, () => this.toggle());
    this.chips = SIGNS.map((s, i) => { const b = h('button', { class: 'chip on', attr: { tabindex: -1 } }, h('b', { attr: { 'aria-hidden': 'true' } }, String(i + 1)), pic(s), h('span', {}, s.t)); press(b, () => S.make(i)); return b; }); this.list = h('div', { class: 'signs off', attr: { role: 'group', 'aria-label': tx('Signs', 'Isyarat') } }, ...this.chips);
    this.balloons = [0, 1].map((i) => { const el = h('div', { class: 'said off' + (i ? ' theirs' : ''), attr: { 'aria-hidden': 'true' } }); return { el, was: null, w: 90 }; }); this.pins = [0, 1].map(() => { const tip = h('i', {}), txt = h('span', {}), el = h('div', { class: 'pin off', attr: { 'aria-hidden': 'true' } }, tip, txt); return { el, txt, tip, was: null, n: 0, w: 60 }; });
    hud.root.append(...this.pins.map((p) => p.el), ...this.balloons.map((b) => b.el), this.list); const paint = () => { const d = inp.device; this.key.innerHTML = d === 'touch' ? '' : `<kbd class="key">${d === 'kb' ? 'T' : '✚↑'}</kbd>`; this.list.classList.toggle('bare', d !== 'kb'); }; paint(); on('device', paint);
    on('btn', (b: string, e?: KeyboardEvent) => { if (b === 'sign' || (b === 'up' && !e && (inp.device === 'xbox' || inp.device === 'ps') && !S.open)) { if (S.may) this.toggle(); } });
  }
  private toggle() { const S = G.signs; if (S.open) { S.open = false; return; } if (!S.may) return; S.open = true; this.at = 0; if (inp.device === 'kb') announce(L(tx('Signs, one to eight', 'Isyarat, satu sampai delapan')) + ': ' + SIGNS.map((s, i) => `${i + 1} ${L(s.t)}`).join(', ')); }
  /** Before the valley sees the buttons: with a pad, they are for the list while it is open. */
  steer() {
    const S = G.signs; if (!S.open || (inp.device !== 'xbox' && inp.device !== 'ps')) return; const n = SIGNS.length, w = 4; if (inp.take('left')) this.at = (this.at + n - 1) % n; if (inp.take('right')) this.at = (this.at + 1) % n; if (inp.take('up') && this.at >= w) this.at -= w; if (inp.take('down')) { if (this.at < w) this.at += w; else S.open = false; } if (inp.take('jump') || inp.take('act')) S.make(this.at);
  }
  update(ang: (x: number, z: number) => number) {
    const S = G.signs, live = !!G.both?.other; if (live !== this.live) { this.live = live; this.btn.hidden = !live; if (live) cue(this.btn, 'new2', 6000); } if (S.open !== this.shown) { this.shown = S.open; this.list.classList.toggle('off', !S.open); this.btn.setAttribute('aria-expanded', String(S.open)); }
    if (S.open) { const pad = inp.device === 'xbox' || inp.device === 'ps'; this.chips.forEach((c, i) => c.classList.toggle('at', pad && i === this.at)); } const edge = this.hud.buddyAt;
    for (const i of [0, 1]) {
      const s = S.said[i], b = this.balloons[i]; if ((s?.sign ?? null) !== b.was || (s && s.t < 0.02)) { b.was = s?.sign ?? null; if (s) { clear(b.el).append(pic(s.sign), h('span', {}, s.sign.t)); b.el.classList.remove('off'); b.el.style.setProperty('--fr', G.both.hue); cue(b.el, 'pop', 420); b.w = b.el.offsetWidth; if (i) announce(`${L(tx('Your friend', 'Temanmu'))}: ${L(s.sign.t)}`); } else b.el.classList.add('off'); }
      if (s) { const o = i ? G.both.other : null; let x: number, y: number, out = false; if (i && !o) { b.el.classList.add('off'); continue; } const P = o ? o.top(T) : T.copy(G.player.human.headTop.position).applyMatrix4(G.player.human.root.matrixWorld), q = onScreen(P.setY(P.y + 0.3)); x = q.x; y = q.y; if (i && edge.on) { x = edge.x; y = edge.y - (edge.out ? 26 : 44); out = edge.out; } else if (!q.f) { b.el.classList.add('off'); continue; } if (G.player.state === 'ride') y -= 36; b.el.classList.remove('off'); const m = b.w / 2 + 8, top = Math.max(50, cardBottom() + 44), fx = clamp(x, m, innerWidth - m), fy = clamp(y, top, innerHeight - 40); b.el.classList.toggle('bare', out || Math.abs(fx - x) > b.w / 2 - 12 || fy - y > 14); b.el.style.transform = `translate(${(fx - b.w / 2).toFixed(1)}px, ${fy.toFixed(1)}px) translateY(-100%)`; }
      this.pin(i, ang);
    }
  }
  /** Where the finger pointed, for as long as anybody might need to find it. */
  private pin(i: number, ang: (x: number, z: number) => number) {
    const S = G.signs, k = S.marks[i], p = this.pins[i]; if ((k?.sign ?? null) !== p.was) { p.was = k?.sign ?? null; p.n = 0; if (k) { clear(p.tip).append(pic(k.sign)); p.el.style.setProperty('--fr', i ? G.both.hue : '#ffd977'); cue(p.el, 'pop', 500); } } p.el.classList.toggle('off', !k || k.t > 8.6); if (!k) return;
    const w = S.where(k, T), me = G.player.pos, d = Math.hypot(w.x - me.x, w.z - me.z); w.y += k.sign.mark === 'machine' ? 3.1 : 0.7; const q = onScreen(w), m = 30, top = Math.max(60, cardBottom() + 12), low = innerHeight - 40, out = !q.f || q.x < m || q.x > innerWidth - m || q.y < top || q.y > low; let x = q.x, y = q.y; if (out) { const a = (ang(w.x, w.z) * Math.PI) / 180, rx = innerWidth / 2 - m, ry = (low - top) / 2, z = 1 / Math.max(Math.abs(Math.sin(a)) / rx, Math.abs(Math.cos(a)) / ry); x = innerWidth / 2 + Math.sin(a) * z; y = clamp((low + top) / 2 - Math.cos(a) * z, top, low); }
    if (p.n++ % 12 === 0) { const n = Math.round(d / 0.75), s = L(tx(`${n} paces`, `${n} langkah`)); if (s !== p.txt.textContent) { p.txt.textContent = s; p.w = p.el.offsetWidth; } } p.el.classList.toggle('rim', out); p.el.style.transform = `translate(${clamp(x - p.w / 2, 6, innerWidth - p.w - 6).toFixed(1)}px, ${(y - (out ? 14 : 44)).toFixed(1)}px)`;
  }
}
