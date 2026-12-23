// The pace keeper against pretend phones: how sharp the picture gets on a good one, a middling one, a poor one and a hot one, and how long anything is slower than it should be meanwhile. node tools/adapt.mjs
import { open } from './shot.mjs';
const { browser, page, errors, ready } = await open({ w: 844, h: 390, dpr: 2.625, mobile: true }); await ready(); let bad = 0;
const rows = await page.evaluate(() => {
  const G = VOA, P = G.pace, out = [], size = G.r.resize; let sizes = 0; G.paused = true; G.r.resize = () => { sizes++; };
  /** Milliseconds a frame takes: what does not depend on the number of pixels, and what does (at the size a phone starts with). */
  const phones = { good: [() => 4 + 2.5, 2.1, 2.25], middling: [(k) => 5 + 6 * k, 1.45, 1.85], poor: [(k) => 8 + 12 * k, 1.2, 1.3], 'very poor': [(k) => 8 + 30 * k, 0.75, 0.95], hopeless: [(k) => 10 + 130 * k, 0.55, 0.65], 'slow at everything else': [() => 26, 1.2, 1.3], 'thirty a second': [(k) => Math.max(33.3, 5 + 3 * k), 1.2, 1.3], 'hundred and twenty a second': [(k) => Math.max(8.3, 3 + 2 * k), 2.1, 2.25], 'gets hot after a minute': [(k, t) => (4 + 3 * k) * (t > 60 ? 2 : 1), 1.4, 2], 'hot for a while': [(k, t) => (4 + 3 * k) * (t > 60 && t < 90 ? 2.4 : 1), 2, 2.25] }; phones.good[0] = (k) => 4 + 2.5 * k;
  for (const [name, [cost, lo, hi]] of Object.entries(phones)) {
    localStorage.removeItem('voa.sharp'); G.setSetting('quality', 'low'); G.setSetting('quality', 'auto'); sizes = 0; const first = P.dpr; let t = 0, slow = 0, best = 0, when = 0, own = 0, debt = 0; const start = cost(1, 0);
    while (t < 300) { const was = P.dpr, c = Math.max(name.startsWith('hundred') ? 8.3 : 16.7, cost((P.dpr / 1.25) ** 2, t)); debt += c; const vs = name.startsWith('hundred') ? 8.33 : 16.67, ms = Math.max(1, Math.round(debt / vs)) * vs; debt -= ms; P.update(ms); t += ms / 1000; if (c > 20 && c > start * 1.05) slow += ms / 1000; if (P.dpr !== was) when = t; best = Math.max(best, P.dpr); own = c; }
    out.push({ name, first, end: P.dpr, best, when, slow, own, sizes, ok: P.dpr >= lo && P.dpr <= hi && slow < 14 });
  } localStorage.removeItem('voa.sharp'); G.setSetting('quality', 'auto'); G.r.resize = size; return out;
});
for (const r of rows) { if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'BAD '} ${r.name.padEnd(28)} from ${r.first.toFixed(2)} to ${r.end.toFixed(2)}  (${Math.round(390 * 0.8 * r.end)} lines)  last change after ${r.when.toFixed(0).padStart(3)} s  ${r.sizes} changes  ${r.slow.toFixed(1)} s too slow  ends at ${r.own.toFixed(1)} ms`); }
console.log(errors.slice(0, 4).join('\n') || 'console clean'); console.log(bad ? bad + ' bad' : 'all right'); await browser.close(); process.exit(bad || errors.length ? 1 : 0);
