import { L, type Tx } from '../core/i18n';
import { on } from '../core/g';

/** Text that follows the language setting: a pair, a plain string, or something worked out on the spot. */
export type Txt = Tx | string | (() => string);
export const val = (t: Txt): string => (typeof t === 'function' ? t() : L(t as Tx));
type Props = { class?: string; html?: string; on?: Record<string, (e: any) => void>; attr?: Record<string, Txt | number | boolean>; style?: Record<string, string>; click?: (e: MouseEvent) => void };
type Kid = Node | Txt | null | undefined | false;

export function txt(t: Txt): Text { const n = document.createTextNode(val(t)); if (typeof t !== 'string') (n as any)._t = t; return n; }
const isTx = (k: any): k is Tx => Array.isArray(k) && k.length === 2 && typeof k[0] === 'string';
/** Element maker. Strings and [en, id] pairs become text nodes that relabel themselves when the language changes. */
export function h<T extends HTMLElement = HTMLElement>(tag: string, p: Props = {}, ...kids: (Kid | Kid[])[]): T {
  const e = document.createElement(tag) as T; if (p.class) e.className = p.class; if (p.html != null) e.innerHTML = p.html;
  for (const [k, v] of Object.entries(p.attr ?? {})) { if (v === false || v == null) continue; if (isTx(v) || typeof v === 'function') { ((e as any)._a ??= {})[k] = v; e.setAttribute(k, val(v as Txt)); } else e.setAttribute(k, v === true ? '' : String(v)); }
  for (const [k, v] of Object.entries(p.style ?? {})) e.style.setProperty(k, v); for (const [k, f] of Object.entries(p.on ?? {})) e.addEventListener(k, f); if (p.click) e.addEventListener('click', p.click as any);
  put(e, ...kids); return e;
}
export function put(e: HTMLElement, ...kids: (Kid | Kid[])[]) { for (const k of kids) { if (k == null || k === false) continue; if (Array.isArray(k) && !isTx(k)) put(e, ...(k as Kid[])); else e.append(k instanceof Node ? k : txt(k as Txt)); } return e; }
export const clear = (e: HTMLElement) => { e.replaceChildren(); return e; };
export const svg = (s: string): SVGElement => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild as SVGElement; };
/** Re-reads every bound text and attribute under `root`. */
export function relabel(root: Node = document.body) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n: any = w.currentNode;
  while (n) { if (n._t) { const v = val(n._t); if (n.data !== v) n.data = v; } if (n._a) for (const k in n._a) n.setAttribute(k, val(n._a[k])); n = w.nextNode(); }
}
on('setting', (k: string) => { if (k === 'lang') { document.documentElement.lang = L(['en', 'id']); relabel(); } });
export const ui = () => document.getElementById('ui');
/** A phone lying on its side: small lettering, and pages that turn instead of rolling. */
export const pocket = () => innerHeight <= 480;
/** Reads something out to a screen reader without showing it. */
export function announce(s: string) { const l = document.getElementById('live'); l.textContent = ''; setTimeout(() => (l.textContent = s), 30); }
/** Adds a class for a moment. */
export const cue = (e: HTMLElement, c: string, ms = 600) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); setTimeout(() => e.classList.remove(c), ms); };
export const wait = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000));
