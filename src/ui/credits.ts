import { emit } from '../core/g';
import { tx } from '../core/i18n';
import { CREDITS } from '../text/lines';
import { h, ui } from './dom';
import { emblem, ENAMEL } from './icons';
import { enter, leave } from './nav';

/** Who did what. */
export function credits(done?: () => void) {
  const shut = () => { emit('ui', 'back'); leave(el); el.classList.add('out'); setTimeout(() => el.remove(), 300); done?.(); };
  const el: HTMLElement = h('section', { class: 'over on', attr: { role: 'dialog', 'aria-modal': 'true', 'aria-label': tx('Credits', 'Kredit') } }, h('div', { class: 'sheet credits' }, h('h2', {}, tx('Credits', 'Kredit')), h('div', { class: 'ems', html: [0, 1, 2, 3, 4, 5].map((i) => `<span style="background:${ENAMEL[i][0]}">${emblem(i, 30)}</span>`).join('') }), h('dl', {}, ...CREDITS.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))), h('div', { class: 'row' }, h('button', { class: 'btn', click: shut }, tx('Back', 'Kembali'))))); ui().append(el); enter(el, shut, { focus: el.querySelector<HTMLElement>('.btn') });
}
