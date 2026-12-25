// Looks at the tower: node tools/tower.mjs out-prefix "age:x,y,z,lx,ly,lz,fov[:here]" …
import { open } from './shot.mjs';
import { mkdirSync } from 'node:fs'; import { dirname } from 'node:path';
const [out, ...views] = process.argv.slice(2); mkdirSync(dirname(out + 'x'), { recursive: true });
const { browser, page, errors, ready } = await open({ w: +(process.env.W ?? 1280), h: +(process.env.H ?? 720) }); await ready();
console.log(await page.evaluate(() => { const V = window.VOA, t = performance.now(); document.getElementById('ui').style.display = 'none'; V.setFlag?.('ended', true); V.climb.keep({ seen: true, seed: 7 }); let worst = 0; for (const it = V.tower.build(); ; ) { const a = performance.now(); if (it.next().done) break; worst = Math.max(worst, performance.now() - a); } V.climb.reset(); return `built in ${Math.round(performance.now() - t)} ms, longest piece ${Math.round(worst)} ms`; }));
let i = 0; for (const v of views) {
  const [e, at, here] = v.split(':'), n = at.split(',').map(Number);
  const r = await page.evaluate(([e, n, here]) => { const V = window.VOA; if (V.era !== e) V.setEra(e); V.paused = true; V.eye = n; if (here != null) V.tower.here = here; for (let k = 0; k < 40; k++) { V.draw(true); V.tower.update(1 / 30); V.world.update(1 / 30); } const count = () => { V.r.gl.info.reset(); V.draw(); const q = V.r.gl.info.render; return `${q.calls} calls ${Math.round(q.triangles / 1000)}k`; }; V.tower.group.visible = false; const without = count(); V.tower.group.visible = true; return `${count()} (without the tower ${without})`; }, [+e, n, here == null ? null : +here]);
  await page.screenshot({ path: `${out}${i}.png` }); console.log(i++, v, r);
}
console.log(errors.length ? errors.slice(0, 12).join('\n') : 'console clean'); await browser.close();
