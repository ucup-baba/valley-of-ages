// The journal's page about the clock over the lake, and the map with it on, at every stage of the climb.
//   node tools/book.mjs <out-prefix> [w h] [id|en] [mobile]
import { open } from './shot.mjs';
const [out, w = '1280', h = '720', lang = 'id', mob = ''] = process.argv.slice(2), phone = mob === 'mobile', { browser, page, errors, ready } = await open({ w: +w, h: +h, mobile: phone }); await ready(); const zz = (ms) => new Promise((r) => setTimeout(r, ms));
const F = () => page.frames().find((f) => f !== page.mainFrame()) ?? page.mainFrame(), ev = (f, ...a) => F().evaluate(f, ...a);
const stages = { new: { at: 1, best: 0 }, five: { at: 6, best: 5 }, ten: { at: 11, best: 10 }, won: { at: 12, best: 11, won: 1 }, home: { at: 12, best: 11, won: 1, time: 143, homed: true }, high: { at: 23, best: 27, won: 2, time: 118, homed: true } };
await ev((lang) => { const V = VOA; V.paused = true; V.setSetting('lang', lang); V.setFlag('ended', true); V.setFlag('wax2', true); V.save.visited = [0, 1, 2, 3, 4, 5]; V.save.shards = [0, 1, 2, 3, 4, 5]; V.save.said.push('tower.in'); V.climb.make(true); }, lang);
for (const [n, { homed, ...k }] of Object.entries(stages)) {
  await ev((k, homed) => { const V = VOA; if (homed) V.setFlag('homed', true); else delete V.save.f.homed; V.save.f.tower = { seen: true, seed: 7, won: 0, ...k }; V.climb.settle(); V.sim(0.3); V.journal.open('clock'); }, k, !!homed); await zz(500);
  const r = await ev(() => { const l = []; for (const p of document.querySelectorAll('.book > .pg .pgc')) if (p.scrollHeight > p.clientHeight + 1) l.push(`a page rolls by ${p.scrollHeight - p.clientHeight}px`); const c = document.querySelector('.planbox canvas'); return { tab: VOA.journal.tab, plan: c && [c.clientWidth, c.clientHeight], tabs: [...document.querySelectorAll('.tab')].filter((t) => t.offsetParent).map((t) => Math.round(t.getBoundingClientRect().height)).join(), l }; }); console.log(n.padEnd(5), JSON.stringify(r)); await page.screenshot({ path: `${out}${n}.jpg`, type: 'jpeg', quality: 90 });
  if (phone) { const more = await ev(() => { const e = document.querySelector('.ear.on1'); const was = VOA.journal.tab; e?.click(); return VOA.journal.tab === was; }); await zz(900); if (more) await page.screenshot({ path: `${out}${n}2.jpg`, type: 'jpeg', quality: 90 }); }
  await ev(() => VOA.journal.shut()); await zz(400);
}
for (const e of [0, 1, 2, 3, 4, 5]) { await ev((e) => { VOA.journal.open('map'); document.querySelectorAll('.ages .ag')[e].click(); }, e); await zz(420); await page.screenshot({ path: `${out}map${e}.jpg`, type: 'jpeg', quality: 90 }); await ev(() => VOA.journal.shut()); await zz(320); }
console.log([...new Set(errors)].slice(0, 6).join('\n') || 'console clean'); await browser.close();
