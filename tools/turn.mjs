// A phone held upright, laid down, and held upright again: the sheet that asks for it to be turned, and the game waiting meanwhile.
// node tools/turn.mjs [lang]
import { open } from './shot.mjs';
import { mkdirSync } from 'node:fs';
const out = process.env.OUT ?? 'shots/', lang = process.argv[2] ?? 'id'; mkdirSync(out, { recursive: true }); const zz = (ms) => new Promise((r) => setTimeout(r, ms));
const { browser, page, errors } = await open({ w: 390, h: 844, mobile: true, dpr: 2, url: 'http://localhost:5199/?dev=title' }); let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log(v ? 'ok  ' : 'BAD ', n); };
await page.evaluate((l) => { localStorage.clear(); localStorage.setItem('valley-of-ages.settings', JSON.stringify({ lang: l })); }, lang); await page.reload({ waitUntil: 'domcontentloaded' });
const size = (w, h) => page.setViewport({ width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 2, isLandscape: w > h }), sheet = () => page.evaluate(() => !!document.querySelector('.turnit')), held = () => page.evaluate(() => !!window.VOA.paused), time = () => page.evaluate(() => window.VOA.time);
await zz(1800); ok('upright at the start: the sheet is up', await sheet()); await page.screenshot({ path: out + 'turn-1.png' });
await size(844, 390); await zz(500); ok('laid down: the sheet is gone', !(await sheet())); await page.waitForFunction(() => document.querySelector('.title.live'), { timeout: 60000 }); await zz(2600); ok('the title page runs', !(await held())); await page.screenshot({ path: out + 'turn-2.png' });
await size(390, 844); await zz(600); ok('upright again: the sheet is up', await sheet()); ok('and the game waits', await held()); const t = await time(); await zz(500); ok('time stands still', t === (await time()));
const b = await page.$('.turnit .btn'); ok('a button to turn it', !!b); if (b) { await b.tap(); await zz(900); console.log('     full screen', await page.evaluate(() => !!document.fullscreenElement), await page.evaluate(() => `${innerWidth}x${innerHeight} ${screen.orientation?.type}`)); await page.evaluate(() => document.exitFullscreen?.().catch(() => 0)); }
await size(844, 390); await zz(600); ok('down again: on it goes', !(await sheet()) && !(await held()));
await size(800, 1180); await zz(500); ok('a tablet may be held upright', !(await sheet()));
await size(844, 390); await zz(300); const go = await page.$('.title .menu .btn'); await go.tap(); await zz(2500); await page.screenshot({ path: out + 'turn-3.png' }); ok('begins', await page.evaluate(() => window.VOA.mode !== 'title'));
console.log(errors.length ? errors.slice(0, 10).join('\n') : 'console clean'); await browser.close(); process.exit(bad || errors.length ? 1 : 0);
