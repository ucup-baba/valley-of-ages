// The first thing to run, and nearly everywhere all it does is to start the game.
// On a phone the game is always played lying down: held upright, with the rotation locked, or with the browser told to show the desktop site.
// It gets a frame of its own there, the size of the phone on its side, and the frame is turned for as long as the phone stands upright.
// Inside, nothing has to know: sizes, fingers and style sheets all see a wide screen.
import { host, onPhone } from './core/phone';

const ask = new URLSearchParams(location.search);
/** The program is kept as text, so that only the window that plays it has to read it. */
function start() { const text = document.getElementById('game'), s = document.createElement('script'); s.type = 'module'; s.textContent = text.textContent; text.replaceWith(s); }

function lying() {
  const f = document.createElement('iframe'), edge = document.createElement('i'); f.className = 'lying'; f.title = 'Valley of Ages'; f.allow = 'autoplay *; fullscreen *; gamepad *; camera *; clipboard-read *; clipboard-write *; screen-wake-lock *;' + ('share' in navigator ? ' web-share *' : ''); f.srcdoc = '<!doctype html>' + document.documentElement.outerHTML;
  edge.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  let up = false, k = 1;
  /** Tells the frame which way it lies, and where the notch is as seen from inside: turned, the left of the game lies along the top of the phone. */
  const dress = (d: Document | null) => {
    const e = d?.documentElement, c = getComputedStyle(edge) as any, at = up ? ['Top', 'Right', 'Bottom', 'Left'] : ['Left', 'Top', 'Right', 'Bottom']; if (!e) return;
    e.classList.toggle('up', up); ['--sl', '--st', '--sr', '--sb'].forEach((v, i) => e.style.setProperty(v, `${(parseFloat(c['padding' + at[i]]) || 0) / k}px`));
  };
  const lay = () => {
    const W = innerWidth, H = innerHeight, side = Math[(up = H > W) ? 'min' : 'max'](screen.width, screen.height) || W; k = Math.max(1, W / side, 1 / (window.visualViewport?.scale || 1));
    const long = up ? H : W, short = up ? W : H, w = Math.round(long / k), h = Math.round(short / k), size = `scale(${long / w}, ${short / h})`;
    f.style.width = w + 'px'; f.style.height = h + 'px'; f.style.transform = up ? `translateX(${W}px) rotate(90deg) ${size}` : size === 'scale(1, 1)' ? '' : size; dress(f.contentDocument);
  };
  // some phones only know their new size a moment after they have said that it changed
  const soon = () => { lay(); for (const ms of [120, 400, 900]) setTimeout(lay, ms); };
  (window as any).VOA_PAGE = { dress }; f.addEventListener('load', () => { f.contentWindow.focus(); soon(); }); document.body.replaceChildren(edge, f); lay();
  for (const e of ['resize', 'orientationchange']) addEventListener(e, soon); new ResizeObserver(lay).observe(edge, { box: 'border-box' });
}

if (host !== window) { (host as any).VOA_PAGE.dress(document); start(); }
else {
  // put on the home screen, it opens without the browser round it
  if (/^https?:$/.test(location.protocol)) for (const [rel, href] of [['manifest', 'manifest.webmanifest'], ['apple-touch-icon', 'icon-180.png']]) document.head.append(Object.assign(document.createElement('link'), { rel, href }));
  if (onPhone() && (!ask.has('dev') || ask.has('frame'))) lying(); else start();
}
