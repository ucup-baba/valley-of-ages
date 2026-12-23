const coarse = () => matchMedia('(pointer: coarse)').matches, touch = () => coarse() || navigator.maxTouchPoints > 0;
/**
 * A phone: played with the fingers, and no bigger than a hand. Tablets may be held any way up.
 * Goes by the device and not by the window: a browser told to show the desktop site gives a phone a page 980 wide, and shrinks it to fit.
 * It may even say that there is a mouse, and so do some phones that come with a pen; but they still count their fingers.
 */
export const onPhone = () => { const short = Math.min(screen.width, screen.height); return (touch() && (short < 500 || (window.visualViewport?.scale ?? 1) < 0.7)) || (coarse() && short < 620); };
/** Whether it is played with the fingers, as far as can be told before the first touch. */
export const fingers = () => coarse() || onPhone();

/** The window that has the whole screen. On a phone that is the page round the game (see `page.ts`), anywhere else the game's own. */
export const host: Window = (() => { try { return parent !== window && (parent as any).VOA_PAGE ? parent : window; } catch { return window; /* in somebody else's frame */ } })();
