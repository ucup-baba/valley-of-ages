import { emit, on } from '../core/g';
import { inp } from '../core/input';

/** Whatever has the player's attention: menus, the machine's panel, a conversation. Keyboard and pad both steer the top one. */
interface Layer { el: HTMLElement; back?: () => void; free?: boolean; /** The main buttons mean something else here, until a control has the focus. */ pass?: boolean; /** Where the focus was before. */ from?: HTMLElement }
const stack: Layer[] = []; let kept: HTMLElement | null = null;
const FOCUS = 'button:not([disabled]),[tabindex="0"],input:not([disabled]),select,a[href]';
export const top = () => stack[stack.length - 1];
export const busy = () => stack.length > 0;
/** When a layer last opened or closed, so that one press never does two things. */
export let layerAt = 0; const stamp = () => { layerAt = performance.now(); };
const items = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>(FOCUS)].filter((e) => e.offsetParent !== null && !e.closest('[inert]') && getComputedStyle(e).visibility !== 'hidden');

export function enter(el: HTMLElement, back?: () => void, o: { focus?: HTMLElement | null; free?: boolean; pass?: boolean } = {}) {
  stamp(); if (!stack.length) kept = document.activeElement as HTMLElement; stack.push({ el, back, free: o.free, pass: o.pass, from: document.activeElement as HTMLElement }); const f = o.focus === undefined ? items(el)[0] : o.focus; if (f) requestAnimationFrame(() => f.focus({ preventScroll: true, focusVisible: inp.device !== 'touch' } as any)); emit('layer', stack.length);
}
export function leave(el: HTMLElement) {
  const i = stack.findIndex((l) => l.el === el); if (i < 0) return; stamp(); const [was] = stack.splice(i, 1), t = top(); if (t) { const l = items(t.el); (was.from && l.includes(was.from) ? was.from : l[0])?.focus({ preventScroll: true }); } else (document.getElementById('view') ?? kept)?.focus({ preventScroll: true }); emit('layer', stack.length);
}
/** Shuts whatever is open, one after the other: there is no longer anything underneath. */
export function shutAll() { for (let i = 0; i < 9 && top(); i++) { const t = top(); t.back?.(); if (top() === t) leave(t.el); } }
/** Moves the focus to the nearest control in a direction. */
export function move(dx: number, dy: number): boolean {
  const t = top(); if (!t) return false; const list = items(t.el), a = document.activeElement as HTMLElement; if (!list.length) return false; if (!list.includes(a)) { list[0].focus(); return true; }
  const r = a.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; let best: HTMLElement | null = null, bs = 1e9;
  for (const e of list) { if (e === a) continue; const q = e.getBoundingClientRect(), x = q.x + q.width / 2 - cx, y = q.y + q.height / 2 - cy, along = dx ? x * dx : y * dy, off = dx ? Math.max(0, Math.abs(y) - (q.height + r.height) / 2) * 3 + Math.abs(y) * 0.35 : Math.max(0, Math.abs(x) - (q.width + r.width) / 2) * 2 + Math.abs(x) * 0.25; if (along < 4) continue; const s = along + off; if (s < bs) { bs = s; best = e; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); emit('ui', 'move'); return true; } return false;
}
const nudge = (e: HTMLElement, d: number) => { if (e instanceof HTMLInputElement && e.type === 'range') { const s = +e.step || 1; e.value = String(+e.value + d * s * Math.max(1, Math.round((+e.max - +e.min) / s / 20))); e.dispatchEvent(new Event('input', { bubbles: true })); return true; } if ((e as any)._nudge) { (e as any)._nudge(d); return true; } return false; };
document.addEventListener('keydown', (e) => {
  const t = top(); if (!t) return; const D: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, d = D[e.code], a = document.activeElement as HTMLElement;
  if (d) { if (d[0] && a && nudge(a, d[0])) { e.preventDefault(); return; } if (a instanceof HTMLSelectElement) return; move(d[0], d[1]); e.preventDefault(); }
  if (e.code === 'Tab') { const l = items(t.el); if (!l.length) return; const i = l.indexOf(a), n = e.shiftKey ? (i <= 0 ? l.length - 1 : i - 1) : i === l.length - 1 || i < 0 ? 0 : i + 1; l[n].focus(); e.preventDefault(); }
});
on('btn', (b: string, ev?: KeyboardEvent) => {
  const t = top(); if (!t) return; if (b === 'back') { t.back?.(); return; } if (ev) return; const a = document.activeElement as HTMLElement;
  if (b === 'up') move(0, -1); else if (b === 'down') move(0, 1); else if (b === 'left' || b === 'right') { const d = b === 'left' ? -1 : 1; if (!nudge(a, d)) move(d, 0); } else if (b === 'jump' || b === 'act') { if (t.el.contains(a)) a.click(); else if (!t.pass) items(t.el)[0]?.focus(); }
});
/** The left stick also steers menus, one step per push. */
let stick = 0; export function navStick(dt: number) { stick -= dt; if (!top() || top().free || inp.device === 'kb' || inp.device === 'touch') return; const x = inp.x, y = inp.y; if (Math.max(Math.abs(x), Math.abs(y)) < 0.5) { stick = 0; return; } if (stick > 0) return; stick = 0.24; if (Math.abs(x) > Math.abs(y)) { if (!nudge(document.activeElement as HTMLElement, Math.sign(x))) move(Math.sign(x), 0); } else move(0, -Math.sign(y)); }

