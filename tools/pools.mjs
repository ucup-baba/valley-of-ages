// Can everybody in the water be met? node tools/pools.mjs [ages]   Goes near each kind the way a player would, and waits for the journal to notice.
import { open } from './shot.mjs';
import { mkdirSync } from 'node:fs';
const dir = process.env.OUT || 'shots/'; mkdirSync(dir, { recursive: true }); const [ages = '0,1,2,3,4,5'] = process.argv.slice(2), { browser, page, errors, ready } = await open({ w: 900, h: 506 }); await ready(); let bad = 0, n = 0;
await page.evaluate(() => { VOA.paused = true; VOA.mode = 'play'; });
for (const e of ages.split(',').map(Number)) for (const id of await page.evaluate((e) => { VOA.setEra(e); VOA.sim(0.3, null, 1 / 30); return VOA.sea.schools[e].map((s) => s.R.id); }, e)) {
  const r = await page.evaluate((e, id) => {
    const G = VOA, P = G.player, s = G.sea.who(id, e), w = G.iceY ?? G.dev.U.uWater.value; if ((G.save.f.sea ?? []).includes(id)) return ['on the way', 0]; const t0 = G.time, d0 = 4 + s.L * 0.6; let on = false;
    for (let k = 0; k < 7 && !on; k++) {
      const f = s.list[k % s.list.length]; let best = null; for (let i = 0; i < 24; i++) { const a = i * 0.262, x = f.x + Math.cos(a) * d0, z = f.z + Math.sin(a) * d0, dip = w - G.terrain.h(x, z), q = Math.abs(dip - (s.R.mind === 'crawl' ? -0.3 : 2.4)); if (Math.hypot(x, z) < 108 && (!best || q < best[2])) best = [x, z, q]; }
      const yaw = Math.atan2(f.x - best[0], f.z - best[1]); P.place(best[0], best[1], yaw); G.cam.yaw = yaw + Math.PI; G.cam.pitch = 0.15; G.cam.snap?.(); const deep = G.iceY == null && w - G.terrain.h(best[0], best[1]) > 2.1;
      for (let t = 0; t < 7 && !on; t += 1 / 30) { const a = Math.atan2(f.x - P.pos.x, f.z - P.pos.z); G.cam.yaw = a + Math.PI; const under = deep && f.y < w - 0.9 && !s.R.shade && s.R.mind !== 'far'; G.sim(1 / 30, { sprint: under && t < 5 }, 1 / 30); if (Math.round(t * 30) % 6 === 0) { G.draw(true); G.dev.U.uSea.value.w = G.r.camera.position.y < w - 0.02 && G.iceY == null ? 1 : 0; } on = (G.save.f.sea ?? []).includes(id); }
    } G.draw(); return [on ? 'met' : 'NOT MET', (G.time - t0).toFixed(1), document.querySelector('.tally')?.textContent];
  }, e, id); n++; if (r[0] === 'NOT MET') bad++; console.log(`${e} ${id.padEnd(11)} ${r.join('  ')}`); if (process.env.PICS && process.env.PICS.split(',').includes(id)) await page.screenshot({ path: `${dir}pool_${id}.png` });
}
console.log('met', await page.evaluate(() => (VOA.save.f.sea ?? []).length), 'of', n, 'loose', await page.evaluate(() => (VOA.save.f.loose ?? []).join(' ')), errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close(); process.exit(bad || errors.length ? 1 : 0);
