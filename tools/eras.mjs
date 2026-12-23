// Contact sheet of all six ages: node tools/eras.mjs out-prefix x y z tx ty tz
import { open } from './shot.mjs';
import { mkdirSync } from 'node:fs';
const [out, ...c] = process.argv.slice(2); mkdirSync('shots', { recursive: true });
const { browser, page, errors, ready } = await open({ w: 960, h: 540 });
await ready();
for (let i = 0; i < 6; i++) {
  await page.evaluate((i, c) => { VOA.setEra(i); if (c.length) VOA.cam(...c); }, i, c.map(Number));
  await new Promise((r) => setTimeout(r, 250));
  await page.screenshot({ path: `shots/${out}${i}.png` });
}
console.log('ms', await page.evaluate('VOA.ms'), errors.length ? errors.slice(0, 10).join('\n') : 'console clean');
await browser.close();
