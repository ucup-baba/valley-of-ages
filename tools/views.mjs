// Many pictures from one page load: node tools/views.mjs prefix era "x,y,z,tx,ty,tz[,fov]" ... (y values starting with + are above ground)
import { open } from './shot.mjs';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [out, era, ...views] = process.argv.slice(2); mkdirSync('shots', { recursive: true });
const { browser, page, errors, ready } = await open({ w: 1120, h: 630 }); await ready();
const files = [];
for (const [i, v] of views.entries()) {
  const [e, s] = v.includes('@') ? v.split('@') : [era, v];
  if (process.env.FLAGS) await page.evaluate((f) => { Object.assign(VOA.save.f, JSON.parse(f)); VOA.world.eras.forEach((e) => e.refresh()); }, process.env.FLAGS);
  await page.evaluate((e, s) => { if (VOA.era !== +e) VOA.setEra(+e); const a = s.split(','), g = (k) => (a[k + 1][0] === '+' ? Math.max(VOA.terrain.h(+a[k], +a[k + 2]), 0) + +a[k + 1] : +a[k + 1]); VOA.eye = [+a[0], g(0), +a[2], +a[3], g(3), +a[5], +(a[6] ?? 52)]; VOA.player.place(VOA.eye[0], VOA.eye[2], 0); VOA.player.human.root.visible = false; VOA.player.umb.group.visible = false; }, e, s);
  await new Promise((r) => setTimeout(r, 420)); files.push(`shots/${out}_${i}.png`); await page.screenshot({ path: files.at(-1) });
}
console.log(await page.evaluate('JSON.stringify({ms:+VOA.ms.toFixed(1),calls:VOA.r.gl.info.render.calls,tris:VOA.r.gl.info.render.triangles,geo:VOA.r.gl.info.memory.geometries})'));
console.log(errors.length ? errors.slice(0, 10).join('\n') : 'console clean'); await browser.close();
if (files.length > 1) execFileSync('sh', ['tools/grid.sh', `shots/${out}.png`, '2', '960', ...files]);
