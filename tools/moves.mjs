// The umbrella drill frame by frame. node tools/moves.mjs out "slash,back,thrust" [framesEach] ; env W H TILE CAM="yaw,pitch,dist" ERA AT="x,z"
import { open } from './shot.mjs';
import { execFileSync } from 'node:child_process';
const [out, ids, n = '8'] = process.argv.slice(2), dir = process.env.OUT || 'shots/', [cy, cp, cd] = (process.env.CAM || '0.9,0.16,4.4').split(',').map(Number), [ax, az] = (process.env.AT || '10,14').split(',').map(Number);
const { browser, page, errors, ready } = await open({ w: +(process.env.W || 460), h: +(process.env.H || 400) }); await ready(); const files = [];
await page.evaluate((era, cy, cp, cd, ax, az) => { const G = VOA, P = G.player; G.paused = true; G.mode = 'play'; G.setSetting('foes', 'off'); document.querySelector('#ui').style.display = 'none'; G.travel.s = era; G.setEra(era); G.s = era; P.place(ax, az, 0.4); G.sim(0.6); Object.assign(window, { G, P }); window.view = () => { const a = 0.4 + cy, x = P.pos.x + Math.sin(0.4) * 0.3, z = P.pos.z + Math.cos(0.4) * 0.3, y = Math.max(P.pos.y, G.terrain.h(x, z)); G.eye = [x + Math.sin(a) * cd * Math.cos(cp), y + 1 + Math.sin(cp) * cd, z + Math.cos(a) * cd * Math.cos(cp), x, y + 1.0, z, 40]; }; }, +(process.env.ERA || 2), cy, cp, cd, ax, az);
for (const id of ids.split(',')) {
  const dur = await page.evaluate((id) => { const B = G.brolly; if (id !== 'plunge' && !['back', 'thrust', 'pop'].includes(id)) { P.place(P.pos.x, P.pos.z, 0.4); G.sim(0.5); } if (id === 'plunge' || id === 'air' || id === 'round') { if (id !== 'round' || !P.airborne) { P.pos.y += id === 'plunge' ? 3.4 : 1.8; P.vel.set(0, 1, 0); P.airborne = true; P.set('air'); } G.sim(0.05); } if (id === 'plunge') { B.plunge(P); return 0.7; } B.start(P, id); return B.move.dur; }, id);
  for (let i = 0; i < +n; i++) { const r = await page.evaluate((d) => { let t = 0; while (t < d - 1e-4) { G.step(1 / 120); t += 1 / 120; } view(); G.draw(); return P.state + ' ' + P.t.toFixed(2); }, i ? dur / (+n) : 0.034); files.push(`${dir}${out}_${id}_${i}.png`); await page.screenshot({ path: files.at(-1) }); if (process.env.LOG) console.log(id, i, r); }
  await page.evaluate(() => G.sim(0.02));
}
console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close(); execFileSync('sh', ['tools/grid.sh', `${dir}${out}.png`, n, process.env.TILE || '240', ...files]);
