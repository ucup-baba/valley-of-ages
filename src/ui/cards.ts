import { emit, on } from '../core/g';
import { L, tx, type Tx } from '../core/i18n';
import { save } from '../core/state';
import { ERAS } from '../world/eras';
import { announce, h, pocket, ui, val, type Txt } from './dom';
import { crystalSvg, ICON } from './icons';

/** The larger moments take turns in the middle of the screen; small ones stack in the corner. */
interface Moment { el: () => HTMLElement; hold: number; say: () => string; rank: number }
interface Toast { el: HTMLElement; t: number; make: () => HTMLElement; say: string }
const slips: Toast[] = [], wait: Toast[] = [];
const queue: Moment[] = []; let live: { el: HTMLElement; t: number } | null = null, host: HTMLElement, toasts: HTMLElement;
export function initCards() { host = h('div', { class: 'moment' }); toasts = h('div', { class: 'toasts' }); ui().append(host, toasts); on('arrive', (i: number, first: boolean) => arrival(i, first)); }
const push = (m: Moment) => { const i = queue.findIndex((q) => q.rank < m.rank); if (i < 0) queue.push(m); else queue.splice(i, 0, m); };
export const quiet = () => { queue.length = wait.length = 0; for (const s of slips) s.el.remove(); slips.length = 0; if (live) { live.el.classList.add('out'); const e = live.el; setTimeout(() => e.remove(), 600); live = null; } };
let hush = false; export const hushCards = (v: boolean) => { hush = v; host.classList.toggle('dim', v); toasts.classList.toggle('dim', v); };
/** Lowest edge of the card in the middle of the screen, so that labels can keep clear of it. */
export const cardBottom = () => (live && !hush ? live.el.getBoundingClientRect().bottom : 0);
export function updateCards(dt: number) {
  if (hush) return; for (const s of [...slips]) if ((s.t -= dt) < 0) { slips.splice(slips.indexOf(s), 1); s.el.classList.add('gone'); setTimeout(() => s.el.remove(), 520); } if (wait.length && slips.length < (pocket() ? 1 : 2)) { const s = wait.shift(); s.el = s.make(); toasts.append(s.el); slips.push(s); announce(s.say); }
  if (live) { live.t -= dt; if (live.t < 0) { const e = live.el; e.classList.add('out'); setTimeout(() => e.remove(), 600); live = null; } return; }
  const m = queue.shift(); if (!m || host.childElementCount > 1) { if (m) queue.unshift(m); return; } const el = m.el(); host.append(el); live = { el, t: m.hold }; announce(m.say());
}
export function arrival(i: number, first = true) { const e = ERAS[i]; push({ rank: 5, hold: first ? 4.2 : 2.6, say: () => `${L(e.label)}. ${L(e.name)}. ${L(e.place)}`, el: () => h('div', { class: 'sheet arrive' }, h('div', { class: 'yr' }, e.label), h('div', { class: 'nm' }, e.name), h('div', { class: 'pl' }, e.place)) }); }
/** The same for the floors of a certain clock: what it says on the dial, where one is, and what to make of it. */
/** Nobody wants to be told about a floor they have left. */
export function offFloor() { for (let i = queue.length; i--;) if (queue[i].rank === 6) queue.splice(i, 1); if (live?.el.classList.contains('floor')) { const e = live.el; live = null; e.classList.add('out'); setTimeout(() => e.remove(), 600); } }
export function floorCard(top: Txt, name: Txt, line: Txt, hold = 3.2) { offFloor(); push({ rank: 6, hold, say: () => `${val(top)}. ${val(name)}. ${val(line)}`, el: () => h('div', { class: 'sheet arrive floor' }, h('div', { class: 'yr' }, top), h('div', { class: 'nm' }, name), h('div', { class: 'pl' }, line)) }); }
/** A photograph that comes up slowly in the bath. */
export function sightCard(img: HTMLCanvasElement, title: Txt, line: Txt) { emit('jot'); push({ rank: 2, hold: 6, say: () => `${val(title)}. ${val(line)}`, el: () => h('div', { class: 'sight' }, h('div', { class: 'im' }, img), h('b', {}, title), h('span', {}, line)) }); }
const COUNT: Tx[] = [tx('The first of five', 'Yang pertama dari lima'), tx('Two of five', 'Dua dari lima'), tx('Three of five', 'Tiga dari lima'), tx('Four of five', 'Empat dari lima'), tx('All five', 'Kelimanya')];
export function shardCard(line: Txt) { const have = [...save.shards]; push({ rank: 9, hold: 5.2, say: () => `${L(COUNT[have.length - 1])}. ${val(line)}`, el: () => h('div', { class: 'sheet shardcard' }, h('div', { html: crystalSvg(have, 116) }), h('b', {}, COUNT[have.length - 1]), h('span', {}, line)) }); }
export function findCard(icon: keyof typeof ICON, title: Txt, line: Txt) { push({ rank: 3, hold: 4.4, say: () => `${val(title)}. ${val(line)}`, el: () => h('div', { class: 'sheet shardcard' }, h('div', { html: ICON[icon], style: { color: 'var(--brass-light)', transform: 'scale(2)', margin: '.5rem 0 .9rem' } }), h('b', {}, title), h('span', {}, line)) }); }
/** "This will matter later." */
export function causeCard(line: Txt, head: Txt = tx('This will matter later', 'Ini akan berarti nanti'), icon: keyof typeof ICON = 'link', sec = 7) { wait.push({ el: null, t: sec, say: `${val(head)}. ${val(line)}`, make: () => h('div', { class: 'sheet cause', html: ICON[icon] }, h('b', {}, head), h('span', {}, line)) }); }

