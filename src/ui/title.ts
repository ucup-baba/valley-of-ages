import { emit, G, on } from '../core/g';
import { fill, L, tx, type Tx } from '../core/i18n';
import { clamp, lerp, TAU } from '../core/math';
import { setSetting, settings } from '../core/settings';
import { save } from '../core/state';
import { ERAS } from '../world/eras';
import { PARTY } from '../text/party';
import { credits } from './credits';
import { h, svg, ui } from './dom';
import { called, meet, type Valley } from '../net/meet';
import { crystalSvg } from './icons';
import { enter, leave } from './nav';
import { openSettings } from './settings';
import { canFull, lieDown, toggleFull } from './turn';

const N = (v: number) => +v.toFixed(1), P = (l: [number, number][], z = '') => 'M' + l.map(([x, y]) => `${N(x)} ${N(y)}`).join('L') + z;
/** The machine as M. Tregarron drew it. Every stroke knows when it is drawn: `a` is where in the loading it begins, `w` how long it takes. */
function plans(): string {
  const o: string[] = [], S = (d: string, a: number, w = 0.12, c = '') => o.push(`<path d="${d}" pathLength="1" data-a="${a}" data-w="${w}" class="${c}"/>`), C = (x: number, y: number, r: number, a: number, w = 0.14, c = '') => S(`M${N(x + r)} ${N(y)}A${r} ${r} 0 1 1 ${N(x - r)} ${N(y)}A${r} ${r} 0 1 1 ${N(x + r)} ${N(y)}`, a, w, c), T = (x: number, y: number, t: Tx, a: number, c = '', anchor = 'start') => o.push(`<text x="${x}" y="${y}" data-a="${a}" data-w="0.06" class="${c}" text-anchor="${anchor}">${L(t)}</text>`);
  const cx = 440, gy = 610; // ground line, and the axis of the crystal
  S(`M60 ${gy}H860`, 0.02, 0.16, 'thin'); for (let i = 0; i < 26; i++) S(`M${70 + i * 30} ${gy}l-12 14`, 0.06 + i * 0.004, 0.03, 'thin'); S(`M${cx} 70V640`, 0.04, 0.14, 'axis'); S('M330 372H720', 0.06, 0.12, 'axis');
  // sledge
  S(`M250 596C230 596 214 584 214 566H640C640 584 624 596 604 596Z`, 0.1, 0.1); S(`M236 566V552H618V566`, 0.14, 0.06); for (let i = 0; i < 12; i++) C(256 + i * 31, 581, 3.4, 0.16 + i * 0.004, 0.03, 'thin'); for (const x of [286, 566]) { S(`M${x - 24} 596L${x - 32} ${gy}H${x + 32}L${x + 24} 596`, 0.17, 0.05); }
  // the great wheel behind
  const wx = 560, wy = 372; C(wx, wy, 168, 0.16, 0.2, 'bold'); C(wx, wy, 156, 0.19, 0.18, 'thin'); C(wx, wy, 30, 0.24, 0.08); C(wx, wy, 12, 0.26, 0.05); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, c = Math.cos(a), s = Math.sin(a); S(P([[wx + c * 30, wy + s * 30], [wx + c * 156, wy + s * 156]]), 0.26 + i * 0.008, 0.05, 'thin'); } for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU, c = Math.cos(a), s = Math.sin(a); S(P([[wx + c * 168, wy + s * 168], [wx + c * 176, wy + s * 176]]), 0.32 + i * 0.002, 0.02, 'thin'); }
  // chair
  S(`M352 552V476C352 468 358 462 366 462H470C478 462 484 468 484 476V552`, 0.36, 0.09); S(`M348 462C340 440 352 430 372 430H462C482 430 490 446 482 462`, 0.4, 0.08); S(`M468 432C486 380 496 330 508 296C514 280 534 284 530 304C522 352 506 412 488 462`, 0.42, 0.1, 'bold'); for (let i = 0; i < 4; i++) S(`M${492 + i * 8} ${412 - i * 30}l14 5`, 0.48 + i * 0.01, 0.03, 'thin'); S(`M372 430V398H452`, 0.47, 0.06); C(366, 396, 7, 0.5, 0.03);
  // lever and panel
  S(`M330 560L290 420`, 0.5, 0.06, 'bold'); C(287, 408, 13, 0.54, 0.05); S(`M268 552C262 500 280 470 312 458L336 470C310 484 298 510 302 552Z`, 0.53, 0.08); for (let i = 0; i < 6; i++) { const a = 2.7 + i * 0.24; C(330 + Math.cos(a) * 46, 536 + Math.sin(a) * 60 - 20, 5, 0.58 + i * 0.006, 0.02, 'thin'); }
  // rings
  const ring = (rx: number, ry: number, rot: number, a: number, c = '') => S(P(Array.from({ length: 73 }, (_, i) => { const t = (i / 72) * TAU, x = Math.cos(t) * rx, y = Math.sin(t) * ry, k = Math.cos(rot), q = Math.sin(rot); return [cx + x * k - y * q, 352 + x * q + y * k] as [number, number]; }), 'Z'), a, 0.16, c);
  ring(226, 62, -0.38, 0.52, 'bold'); ring(214, 54, -0.38, 0.55, 'thin'); ring(222, 74, 0.52, 0.58, 'bold'); ring(210, 66, 0.52, 0.61, 'thin'); ring(230, 46, 1.42, 0.64, 'bold'); ring(219, 39, 1.42, 0.67, 'thin');
  // crystal on its stalk
  S(`M${cx - 26} 232C${cx - 40} 262 ${cx - 52} 290 ${cx - 60} 330M${cx + 26} 232C${cx + 40} 262 ${cx + 60} 290 ${cx + 66} 318`, 0.68, 0.07); S(`M${cx - 26} 232Q${cx} 244 ${cx + 26} 232`, 0.71, 0.04); const gem: [number, number][] = [[cx, 98], [cx + 32, 164], [cx + 14, 178], [cx, 226], [cx - 14, 178], [cx - 32, 164]]; S(P([gem[0], gem[1], gem[3], gem[5]], 'Z'), 0.72, 0.09, 'gem bold'); S(P([gem[5], gem[4], gem[2], gem[1]]), 0.76, 0.05, 'gem'); S(P([gem[0], gem[4], gem[3], gem[2], gem[0]]), 0.77, 0.06, 'gem'); for (let i = 0; i < 9; i++) { const a = -Math.PI + (i / 8) * Math.PI; S(P([[cx + Math.cos(a) * 52, 160 + Math.sin(a) * 74], [cx + Math.cos(a) * 66, 160 + Math.sin(a) * 90]]), 0.8 + i * 0.004, 0.03, 'gem thin'); }
  // dimensions and remarks
  const dim = (x0: number, y0: number, x1: number, y1: number, a: number) => { const l = Math.hypot(x1 - x0, y1 - y0), u = (x1 - x0) / l, v = (y1 - y0) / l, ar = (x: number, y: number, s: number): string => `M${N(x + (u * 11 - v * 4) * s)} ${N(y + (v * 11 + u * 4) * s)}L${N(x)} ${N(y)}L${N(x + (u * 11 + v * 4) * s)} ${N(y + (v * 11 - u * 4) * s)}`; S(P([[x0, y0], [x1, y1]]), a, 0.08, 'thin'); S(ar(x0, y0, 1), a + 0.02, 0.03, 'thin'); S(ar(x1, y1, -1), a + 0.05, 0.03, 'thin'); };
  S('M724 98H790M724 610H790', 0.7, 0.05, 'thin'); dim(776, 98, 776, 610, 0.72); T(788, 360, tx('7 ft 2 in', '2,18 m'), 0.8); T(788, 384, tx('(mind the lintel)', '(awas kusen pintu)'), 0.81, 'sm'); dim(214, 648, 640, 648, 0.74); T(427, 672, tx('4 ft 9 in, or it won’t go in the shed', '1,45 m, kalau lebih tak muat di gudang'), 0.82, 'sm', 'middle');
  const call = (x0: number, y0: number, x1: number, y1: number, x2: number, a: number) => { S(`M${x0} ${y0}L${x1} ${y1}H${x2}`, a, 0.05, 'thin'); C(x0, y0, 3, a, 0.02, 'thin'); };
  call(cx - 20, 150, 336, 112, 304, 0.78); T(298, 108, tx('Crystal. One piece.', 'Kristal. Satu bongkah.'), 0.84, 'sm', 'end'); T(298, 128, tx('Keep it in one piece.', 'Jaga supaya tetap satu.'), 0.85, 'sm', 'end'); call(287, 408, 214, 330, 176, 0.8); T(170, 326, tx('Lever.', 'Tuas.'), 0.85, 'sm', 'end'); T(170, 346, tx('Past / Future.', 'Lampau / Depan.'), 0.86, 'sm', 'end'); T(170, 366, tx('Don’t lean.', 'Jangan disandari.'), 0.87, 'sm', 'end'); call(372, 446, 236, 470, 176, 0.82); T(170, 466, tx('Chair. Penhallow’s.', 'Kursi. Milik Penhallow.'), 0.87, 'sm', 'end'); T(170, 486, tx('(ask first)', '(minta izin dulu)'), 0.88, 'sm', 'end'); call(690, 270, 736, 226, 760, 0.83); T(766, 222, tx('Wheel.', 'Roda.'), 0.88, 'sm'); T(766, 242, tx('Goes round.', 'Berputar.'), 0.89, 'sm');
  // the block in the corner
  S('M700 690H900V790H700ZM700 716H900M700 740H900M700 765H900M790 716V790', 0.86, 0.1, 'thin'); T(712, 708, tx('VALLEY OF AGES', 'VALLEY OF AGES'), 0.92, 'cap'); T(708, 733, tx('Drawn', 'Digambar'), 0.93, 'xs'); T(797, 733, tx('M. Tregarron', 'M. Tregarron'), 0.93, 'xs'); T(708, 757, tx('Scale', 'Skala'), 0.94, 'xs'); T(797, 757, tx('about', 'kira-kira'), 0.94, 'xs'); T(708, 782, tx('Tea', 'Teh'), 0.95, 'xs'); T(797, 782, tx('at four', 'jam empat'), 0.95, 'xs');
  return `<svg class="plans" viewBox="20 50 890 750" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${o.join('')}</svg>`;
}
/** Blueprint first, then the valley behind it, still blue. */
export class Title {
  el: HTMLElement; private pap: HTMLElement; private strokes: { e: any; a: number; w: number; t: boolean; d: boolean }[] = []; private p = 0; private want = 0; private bar: HTMLElement; private pc: HTMLElement; private menu: HTMLElement; private last = 0; ready = false; private onReady: () => void = null; private t = 0; blue = 1; on = true; private conf: HTMLElement | null = null;
  constructor(private o: { begin: () => void; resume: () => void; again: () => void; /** Not alone, this time; and if it is clear already with whom, straight there. */ pair: (to?: Valley) => void; /** Something is still being made: does the rest, and says how far it is. */ wait: () => ((show: (p: number) => void) => Promise<void>) | null }) {
    this.pap = h('div', { class: 'paper' }); this.pap.append(svg(plans())); this.gather(); this.pc = h('span', {}, '0%'); this.bar = h('div', { class: 'drawing', attr: { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': tx('Drawing up the plans', 'Menggambar rancangan') } }, h('i', {}, tx('Drawing up the plans', 'Menggambar rancangan')), h('div', { class: 'dimline' }, h('b', {})), this.pc);
    this.menu = h('nav', { class: 'menu', attr: { 'aria-label': tx('Main menu', 'Menu utama') } }); this.menu.inert = true;
    const lang = h('div', { class: 'langs on', attr: { role: 'group', 'aria-label': tx('Language', 'Bahasa') } }, ...(['en', 'id'] as const).map((l) => h('button', { class: 'lg', attr: { 'aria-pressed': String(settings.lang === l), lang: l }, click: () => { setSetting('lang', l); emit('ui', 'ok'); } }, l === 'en' ? 'English' : 'Bahasa Indonesia')));
    this.el = h('section', { class: 'title', attr: { 'aria-label': 'Valley of Ages' } }, this.pap, h('div', { class: 'head' }, h('h1', {}, h('span', {}, 'Valley'), ' ', h('small', {}, 'of'), ' ', h('span', {}, 'Ages')), h('p', {}, tx('One valley, six ages, and a pot of tea.', 'Satu lembah, enam zaman, dan sepoci teh.')), this.menu, this.bar), lang); ui().append(this.el);
    on('setting', (k: string) => { if (k !== 'lang') return; for (const b of lang.querySelectorAll('.lg')) b.setAttribute('aria-pressed', String(b.getAttribute('lang') === settings.lang)); this.pap.replaceChildren(svg(plans())); this.gather(); this.paint(true); }); on('meet', () => this.house());
    const f = (now: number) => { if (!this.on) return; const dt = Math.min(0.1, (now - (this.last || now)) / 1000); this.last = now; if (!this.ready) { this.p = Math.min(this.want, this.p + dt * (this.onReady ? 1.8 : lerp(0.16, 0.62, clamp((this.want - this.p) * 4)))); this.paint(); if (this.p >= 0.999 && this.onReady) { this.ready = true; this.onReady(); } } requestAnimationFrame(f); }; requestAnimationFrame(f);
  }
  private gather() { this.strokes = [...this.pap.querySelectorAll<any>('[data-a]')].map((e) => ({ e, a: +e.dataset.a, w: +e.dataset.w, t: e.tagName === 'text', d: false })); }
  private paint(all = false) { const p = this.p * 1.02; for (const s of this.strokes) { if (s.d && !all) continue; const k = clamp((p - s.a) / s.w); if (k <= 0 && !all) continue; if (s.t) s.e.style.opacity = String(k); else s.e.style.strokeDashoffset = String(1 - k); s.d = k >= 1; } const n = Math.round(this.p * 100); this.pc.textContent = n + '%'; this.bar.setAttribute('aria-valuenow', String(n)); (this.bar.querySelector('.dimline b') as HTMLElement).style.transform = `scaleX(${this.p.toFixed(3)})`; }
  /** How far along things really are; the pen follows. */
  progress(p: number) { this.want = Math.max(this.want, clamp(p)); }
  /** Resolves once the drawing is finished. */
  drawn() { return new Promise<void>((r) => { this.want = 1; this.onReady = r; }); }
  fail(t: Tx) { this.bar.replaceChildren(h('i', {}, t)); this.on = false; }
  show() { this.fill(); this.el.classList.add('live'); setTimeout(() => { this.pap.hidden = true; }, 2300); this.menu.inert = false; enter(this.menu, () => { /* nowhere further back than this */ }, { focus: this.menu.querySelector<HTMLElement>('.btn') }); }
  /** Coming back from the menu inside the game. */
  again() { this.on = true; this.blue = 1; this.t = 0; this.fill(); this.el.classList.remove('go'); ui().append(this.el); this.menu.inert = false; enter(this.menu, () => { /* as above */ }, { focus: this.menu.querySelector<HTMLElement>('.btn') }); }
  /** Somebody in the house has their valley open: that can be had with one press. */
  private house() { const v = meet.list[0], row = this.menu.querySelector('.duo'); if (!row) return; const b = row.querySelector<HTMLElement>('.nearby'); if (!v) { b?.remove(); return; } if (b?.dataset.id === v.id) return; const was = b === document.activeElement; b?.remove(); const n = h('button', { class: 'nearby', attr: { 'data-id': v.id }, click: () => { emit('ui', 'ok'); this.o.pair(v); } }, () => fill(L(PARTY.goTo), { name: L(called(v.n)) })); row.append(n); if (was) n.focus(); }
  private fill() {
    if (settings.nearby) meet.look('title', true);
    const has = save.started, B = (t: Tx, f: () => void, c = 'line') => h('button', { class: c, click: () => { emit('ui', 'ok'); f(); } }, t); this.menu.replaceChildren(); this.menu.append(has ? B(tx('Continue', 'Lanjutkan'), () => this.go(this.o.resume), 'btn big') : B(tx('Begin', 'Mulai'), () => this.go(this.o.begin), 'btn big'));
    if (has) this.menu.append(h('div', { class: 'where' }, h('span', { html: crystalSvg(save.shards, 26) }), h('span', {}, () => `${L(ERAS[save.era].label)} · ${save.shards.length}/5`)), B(tx('Start again', 'Mulai dari awal'), () => this.confirm())); this.menu.append(h('div', { class: 'duo' }, B(PARTY.button, () => this.o.pair())), B(tx('Settings', 'Pengaturan'), () => openSettings()), B(tx('Credits', 'Kredit'), () => credits())); if (canFull()) this.menu.append(B(tx('Full screen', 'Layar penuh'), () => toggleFull())); this.house();
  }
  private confirm() { const shut = () => { leave(this.conf); this.conf.remove(); this.conf = null; }; this.conf = h('section', { class: 'over on', attr: { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': tx('Start again', 'Mulai dari awal') } }, h('div', { class: 'sheet ask' }, h('p', {}, tx('This tears up the journal, and puts everything back where it was. Quite sure?', 'Ini akan merobek jurnalmu dan mengembalikan semuanya seperti semula. Yakin?')), h('div', { class: 'row' }, h('button', { class: 'btn quiet', click: () => { emit('ui', 'back'); shut(); } }, tx('No, keep it', 'Tidak, simpan saja')), h('button', { class: 'btn', click: () => { emit('ui', 'ok'); shut(); this.go(this.o.again); } }, tx('Yes, start again', 'Ya, mulai lagi'))))); ui().append(this.conf); enter(this.conf, shut); }
  /** Off, without anybody having to press the large button. */
  start() { return this.go(save.started ? this.o.resume : this.o.begin); }
  async go(f: () => void) {
    if (!this.on) return; this.on = false; meet.look('title', false); lieDown(); this.menu.inert = true; leave(this.menu); emit('begin');
    const w = this.o.wait(); if (w) { const line = this.bar.querySelector('.dimline b') as HTMLElement, show = (p: number) => { line.style.transform = `scaleX(${p.toFixed(3)})`; this.pc.textContent = Math.round(p * 100) + '%'; }; show(0); this.bar.querySelector('i')!.replaceWith(h('i', {}, tx('Just a moment', 'Sebentar lagi'))); this.el.classList.add('wait'); await w(show); this.el.classList.remove('wait'); }
    this.el.classList.add('go'); setTimeout(() => this.el.remove(), 1300); f();
  }
  /** The camera strolls while nobody has decided anything. */
  camera(dt: number) { this.t += dt; const a = Math.sin(this.t * 0.045) * 0.5, y = G.terrain.h(0, 0), tall = innerWidth / innerHeight < 0.8, c = G.cam.shot; if (!c) return; const sh = ERAS[G.era] ? 0 : 0; c.pos.set(Math.sin(0.5 + a) * 21, y + 6.4 + Math.sin(this.t * 0.06), Math.cos(0.5 + a) * 21); c.look.set(tall ? -4 : -9 + sh, y + (tall ? -4.6 : 4.2), tall ? -6 : -8); c.fov = tall ? 48 : 46; }
}
