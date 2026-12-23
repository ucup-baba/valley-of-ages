// One script, several screens. node tools/ui.mjs out "1280x720,390x844m,844x390m" "js 1" "js 2" ... : runs each snippet, waits, takes a picture after each. "m" = phone.
import { open } from './shot.mjs';
import { execFileSync } from 'node:child_process';
const [out, sizes, ...js] = process.argv.slice(2), waitMs = +(process.env.WAIT || 900), all = [];
await Promise.all(sizes.split(',').map(async (s, k) => {
  const m = s.endsWith('m'), [w, h] = s.replace('m', '').split('x').map(Number), { browser, page, errors, ready } = await open({ w, h, mobile: m }); await ready();
  for (const [i, j] of js.entries()) { const r = await page.evaluate(j).catch((e) => 'EVAL ERROR ' + e.message); if (r != null && k === 0) console.log(i, typeof r === 'string' ? r : JSON.stringify(r)); await new Promise((r) => setTimeout(r, waitMs)); const f = `shots/${out}_${k}_${i}.png`; await page.screenshot({ path: f }); all.push({ k, i, f }); }
  console.log(s, errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close();
}));
all.sort((a, b) => a.k - b.k || a.i - b.i); if (all.length > 1) execFileSync('sh', ['tools/grid.sh', `shots/${out}.png`, process.env.COLS || '3', process.env.TILE || '640', ...all.map((a) => a.f)]);
