import { host, onPhone } from '../core/phone';

const page = host.document;
/** Whether there is a whole screen to be had. */
export const canFull = () => !!page.fullscreenEnabled;
export const isFull = () => !!page.fullscreenElement;
export const onFull = (f: () => void) => { page.addEventListener('fullscreenchange', f); return () => page.removeEventListener('fullscreenchange', f); };
/** Turns the phone's own picture where the browser allows that, which is only on the whole screen. Elsewhere `page.ts` does it. */
const lock = () => { if (onPhone() && isFull()) (host.screen.orientation as any)?.lock?.('landscape')?.catch?.(() => { /* not here, then */ }); };
const fill = () => page.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(lock, () => { /* it was only a suggestion */ });
/** The whole screen, sideways. Has to be called from a tap. */
export function lieDown() { if (!onPhone() || !canFull()) return; if (isFull()) lock(); else fill(); }
export function toggleFull() { if (isFull()) page.exitFullscreen?.().catch(() => { /* already out */ }); else fill(); }
