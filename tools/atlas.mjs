import { open } from './shot.mjs';
const { browser, page, errors, ready } = await open({ w: 1600, h: 800 });
await ready();
console.log(await page.evaluate(() => { const t0 = performance.now(), t = VOA.atlas(384), ms = performance.now() - t0, c = document.createElement('canvas'); c.width = t.image.width; c.height = t.image.height; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(t.image.data), c.width, c.height), 0, 0); c.style.cssText = 'position:fixed;inset:0;width:1600px;height:800px;background:#5d7f8c;z-index:9'; document.body.append(c); VOA.paused = true; return 'atlas ms ' + ms.toFixed(0); }));
await page.screenshot({ path: 'shots/atlas.png' }); console.log(errors.join('\n') || 'console clean'); await browser.close();
