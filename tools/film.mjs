// The scenes nobody walks through, as a strip of pictures. node tools/film.mjs out open|end|title ; W H LANG2 as env
import { open } from './shot.mjs';
import { execFileSync } from 'node:child_process';
const [out, what = 'open'] = process.argv.slice(2), dir = process.env.OUT || 'shots/', { browser, page, errors, ready } = await open({ w: +(process.env.W || 960), h: +(process.env.H || 540), url: 'http://localhost:5199/?dev=title' }); await ready(60000); const files = [];
const snap = async (n) => { files.push(`${dir}${out}_${n}.png`); await page.screenshot({ path: files.at(-1) }); }, run = (sec) => page.evaluate((s) => { VOA.paused = true; VOA.sim(s, null, 1 / 30); VOA.draw(); VOA.draw(); }, sec);
await new Promise((r) => setTimeout(r, 1500)); await page.evaluate((l) => { if (l) VOA.setSetting('lang', l); }, process.env.LANG2 || '');
const begin = async () => { await page.evaluate(() => { VOA.paused = true; [...document.querySelectorAll('button')].find((b) => /Begin|Mulai/.test(b.textContent)).click(); VOA.r.fx.blue.value = 0; }); await new Promise((r) => setTimeout(r, 900)); };
if (what === 'title') { await snap(0); await new Promise((r) => setTimeout(r, 2500)); await snap(1); }
if (what === 'open') { await begin(); for (let i = 0; i < 12; i++) { await run(i ? 0.8 : 0.5); await new Promise((r) => setTimeout(r, 120)); await snap(i); } }
if (what === 'end') {
  await begin(); await page.evaluate((from) => { VOA.sim(9, null, 1 / 30); Object.assign(VOA.save.f, { tin: 'recipe', planted: true, beacon: true, hand: true, thimble: 'given', lantern: 'placed', letter: 'read', letterRead: 5, penned: [0, 1, 2, 3, 4, 5], buried: true, melted: true }); VOA.save.shards = [0, 1, 2, 3, 4]; VOA.ending.start(); VOA.ending.i = from - 1; VOA.sim(0.1); if (from) { VOA.ending.q.splice(0, from); VOA.ending.i = -1; VOA.ending.next(); } }, +(process.env.FROM || 0));
  for (let i = 0; i < 40; i++) { await run(i ? 1.2 : 2.6); await new Promise((r) => setTimeout(r, 140)); const id = await page.evaluate(() => { const e = VOA.ending; return e.stats ? 'stats' : e.i + '.' + e.vi; }); if (id === globalThis.was) continue; globalThis.was = id; await run(0.9); await snap(i); if (id === 'stats') { await run(2); await new Promise((r) => setTimeout(r, 900)); await snap('stats'); break; } }
}
console.log(files.length, errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close(); if (files.length > 1) execFileSync('sh', ['tools/grid.sh', `${dir}${out}.png`, process.env.COLS || '4', process.env.TILE || '480', ...files]);
