import { emit, G, on } from '../core/g';
import { L, L2, tx } from '../core/i18n';
import { announce, h, svg } from './dom';

/** A phone: fingers for a mouse, and no bigger than a hand. Tablets may be held any way up. */
export const onPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 620;
const canFill = () => !!document.fullscreenEnabled;
/** Keeps the picture lying down where the browser allows that, which is only on the whole screen. */
const lock = () => { const o = screen.orientation as any; if (onPhone() && document.fullscreenElement) o?.lock?.('landscape')?.catch?.(() => { /* not here, then */ }); };
/** The whole screen, sideways. Has to be called from a tap. */
export function lieDown() { if (!onPhone() || !canFill()) return; if (document.fullscreenElement) lock(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(lock, () => { /* it was only a suggestion */ }); }

const HEAD = tx('Turn your phone on its side', 'Putar HP-mu ke samping'), WHY = tx('The valley is a good deal wider than it is tall.', 'Lembahnya jauh lebih lebar daripada tingginya.');
let el: HTMLElement | null = null, was = false;
function build(): HTMLElement {
  const pic = svg('<svg class="tp" viewBox="0 0 160 160" width="160" height="160" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M80 12a68 68 0 0 1 60 36M140 48l3-17M140 48l-16-6" opacity=".85"/><g class="ph"><rect x="50" y="26" width="60" height="108" rx="10"/><g transform="rotate(-90 80 80)" stroke-width="2.400"><path d="M33 74v12"/><path d="M44 102c10-12 20-15 30-7 9 7 20 6 30-3 7-6 14-7 22-3"/><circle cx="108" cy="67" r="6"/><path d="M62 84c0-8 5-13 12-13s12 5 12 13zM74 84v11"/></g></g></svg>');
  const e = h('section', { class: 'turnit on', attr: { role: 'dialog', 'aria-modal': 'true', 'aria-label': HEAD } }, pic, h('h2', {}, HEAD), h('p', { class: 'alt' }, () => L2(HEAD)), h('p', {}, WHY));
  if (canFill()) e.append(h('button', { class: 'btn big', click: () => { emit('ui', 'ok'); lieDown(); } }, tx('Turn it for me', 'Putarkan otomatis'))); e.append(h('small', {}, tx('If nothing turns, switch off your phone’s rotation lock.', 'Kalau tidak ikut berputar, matikan kunci rotasi layar di HP-mu.'))); return e;
}
/** On a phone the game is played lying down. Held upright, everything waits. */
function look() {
  const up = onPhone() && innerHeight > innerWidth; if (up === !!el) return;
  if (up) { el = build(); document.body.append(el); was = !!G.paused; G.paused = true; announce(`${L(HEAD)}. ${L(WHY)}`); el.querySelector<HTMLElement>('button')?.focus({ preventScroll: true, focusVisible: false } as any); emit('upright', true); }
  else { el.remove(); el = null; G.paused = was; emit('upright', false); document.getElementById('view')?.focus({ preventScroll: true }); }
}
export function watchTurn() {
  for (const e of ['resize', 'orientationchange']) addEventListener(e, () => { look(); setTimeout(look, 250); }); matchMedia('(orientation: portrait)').addEventListener?.('change', look); document.addEventListener('fullscreenchange', lock); on('setting', (k: string) => { if (k === 'lang' && el) { el.remove(); el = build(); document.body.append(el); } }); look();
  // put on the home screen, it opens without the browser round it, and already lying down
  if (/^https?:$/.test(location.protocol)) document.head.append(h('link', { attr: { rel: 'manifest', href: 'manifest.webmanifest' } }), h('link', { attr: { rel: 'apple-touch-icon', href: 'icon-180.png' } }));
}
