// The machine: close-ups, then a strip of pictures along one journey. node tools/travel.mjs out from to
import { open } from './shot.mjs';
import { execFileSync } from 'node:child_process';
const [out = 'trip', a = '2', b = '3'] = process.argv.slice(2);
const { browser, page, errors, ready } = await open({ w: 960, h: 540 }); await ready(); const files = [];
const snap = async (n) => { files.push(`shots/${out}_${n}.png`); await page.screenshot({ path: files.at(-1) }); };
await page.evaluate((a) => { VOA.save.shards.push(0, 2, 3); VOA.machine.setShards(VOA.save.shards); VOA.setEra(+a); VOA.player.place(3, 5, 3.6); VOA.cam.snap(); VOA.eye = [2.4, 5.2, 4.2, 0, 4.4, 0, 42]; }, a);
await new Promise((r) => setTimeout(r, 500)); await snap('front'); await page.evaluate(() => { VOA.eye = [-3.6, 5.6, -2.6, 0, 4.4, 0, 42]; }); await new Promise((r) => setTimeout(r, 200)); await snap('back');
await page.evaluate(() => { VOA.eye = null; VOA.travel.board(); }); await new Promise((r) => setTimeout(r, 1500)); await snap('sit');
await page.evaluate((b) => { VOA.paused = true; VOA.travel.go(+b); }, b); let i = 0;
for (const t of [0.7, 0.5, 0.5, 0.5, 0.5, 0.9]) { await page.evaluate((t) => { VOA.sim(t); VOA.draw(); VOA.draw(); }, t); await snap('t' + i++); }
await page.evaluate(() => { VOA.sim(6); VOA.draw(); }); await snap('end');
console.log(await page.evaluate('JSON.stringify({s:VOA.travel.s,era:VOA.era,visited:VOA.save.visited,mode:VOA.mode})')); console.log(errors.length ? errors.slice(0, 10).join('\n') : 'console clean'); await browser.close();
execFileSync('sh', ['tools/grid.sh', `shots/${out}.png`, '3', '760', ...files.slice(0, 9)]);
