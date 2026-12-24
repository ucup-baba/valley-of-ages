import * as THREE from 'three';
import { G } from '../core/g';
import { L, tx } from '../core/i18n';
import { clamp } from '../core/math';
import { party } from '../net/party';
import { PARTY } from '../text/party';
import { h } from './dom';
import { cardBottom } from './cards';
import { onScreen, type Hud } from './hud';

const T = new THREE.Vector3();
/** Where the other one has got to: a small tag over their head once they are far off, or at the edge of the screen, pointing. */
export class BuddyUi {
  private el: HTMLElement; private tip: HTMLElement; private txt: HTMLElement; private n = 0; private w = 44; private last = ''; private seen = 0; private far = false; /** The line of text that is being shown, if any: nothing to be hidden behind. */ private line: DOMRect | null = null; /** Where the tag is, and whether that is at the edge. */ at = { on: false, out: false, x: 0, y: 0 };
  constructor(hud: Hud) { this.tip = h('i', {}); this.txt = h('span', {}); this.el = h('div', { class: 'buddy off', attr: { 'aria-hidden': 'true' } }, this.tip, this.txt); hud.root.prepend(this.el); }
  /** `ang` is the bearing of a place seen from here, clockwise from straight ahead, in degrees. */
  update(dt: number, ang: (x: number, z: number) => number) {
    const o = G.both?.other, p = G.player.pos; if (!o || (G.travel.along && o.is)) { this.el.classList.add('off'); this.seen = 0; this.at.on = false; return; }
    const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z), q = onScreen(o.top(T).setY(T.y + 0.34)), m = 34, top = Math.max(64, cardBottom() + 14), low = innerHeight - 46, out = !q.f || q.x < m || q.x > innerWidth - m || q.y < top || q.y > low; this.far = d > (this.far ? 11 : 13); const call = G.signs.calling > 0, on = this.far || (out && d > 4.5) || party.quiet || (call && d > 4); this.at.on = on; this.at.out = out; this.el.classList.toggle('calling', call); this.seen = on ? this.seen + dt : 0; this.el.classList.toggle('off', this.seen < 0.25); if (!on) return;
    let x = q.x, y = q.y, a = Math.PI; if (out) { a = (ang(o.pos.x, o.pos.z) * Math.PI) / 180; const rx = innerWidth / 2 - m, ry = (low - top) / 2, k = 1 / Math.max(Math.abs(Math.sin(a)) / rx, Math.abs(Math.cos(a)) / ry); x = innerWidth / 2 + Math.sin(a) * k; y = clamp((low + top) / 2 - Math.cos(a) * k, top, low); }
    if (this.n++ % 10 === 0 || this.seen <= dt) { const s = party.quiet ? L(PARTY.quiet) : d < 13 && !(call && d > 4) ? '' : L(tx(`${Math.round(d / 0.75)} paces`, `${Math.round(d / 0.75)} langkah`)); if (s !== this.last) { this.last = s; this.txt.textContent = s; this.w = this.el.offsetWidth; } this.el.style.setProperty('--fr', G.both.hue); const c = document.querySelector('.caption:not(.off)'); this.line = c ? c.getBoundingClientRect() : null; }
    const c = this.line; if (c && Math.abs(x - (c.left + c.right) / 2) < (c.width + this.w) / 2 + 6 && y > c.top - 20 && y - (out ? 15 : 34) < c.bottom + 4) y = c.top - (out ? 24 : 6);
    this.at.x = x; this.at.y = y; this.tip.style.transform = `rotate(${a.toFixed(3)}rad)`; this.el.classList.toggle('edge', out); this.el.style.transform = `translate(${clamp(x - this.w / 2, 6, innerWidth - this.w - 6).toFixed(1)}px, ${(y - (out ? 15 : 34)).toFixed(1)}px)`;
  }
}
