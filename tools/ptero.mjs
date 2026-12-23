// The great pterosaur in all its postures. node tools/ptero.mjs out "pose[:angle][:dist][:seconds][:height]" ...   poses: stand, walk, bow, show, glide, flap, dive, flare, bank, climb
import { open } from './shot.mjs';
import { execFileSync } from 'node:child_process';
const [out, ...list] = process.argv.slice(2), { browser, page, errors, ready } = await open({ w: 620, h: 440 }); await ready(); const files = [], dir = process.env.OUT || 'shots/';
await page.evaluate(() => { const G = VOA; G.paused = true; document.querySelector('#ui').style.display = 'none'; G.setEra(2); const a = (window.A = new G.dev.Ptero(1, 2)); G.r.show(a.root, { shadow: 'dynamic' }); G.r.scene.add(a.root); });
for (const [i, q] of list.entries()) {
  const [pose, ang = '0.9', dist = '9', sec = '2.5', rise = '2'] = q.split(':');
  const r = await page.evaluate((pose, ang, dist, sec, rise) => {
    const G = VOA, V = G.dev.THREE.Vector3, p = new V(-14, 0, -30), yaw = 0.6, air = !['stand', 'walk', 'bow', 'show'].includes(pose), g = A.goal; p.y = A.ground(p.x, p.z) + (air ? 7 : 0); A.settle(p, yaw);
    if (pose === 'bow') { g.crouch = 1; g.np = 0.1; g.nc = -0.4; g.hp = -0.3; } else if (pose === 'show') g.show = 1; else if (air) { g.open = 1; A.cur.open = 1; g.eff = pose === 'flap' || pose === 'climb' ? 1 : 0.08; g.tuck = pose === 'dive' ? 1 : 0; g.flare = pose === 'flare' ? 1 : 0; if (pose === 'flare') g.eff = 0.7; g.roll = pose === 'bank' ? 0.7 : 0; g.pitch = pose === 'climb' ? 0.35 : pose === 'dive' ? -0.35 : 0.05; } if (!air && pose !== 'bow') { g.np = 1.12; g.nc = 0.25; g.hp = -0.1; }
    const v = pose === 'walk' ? 2.2 : 0; for (let t = 0; t < sec; t += 1 / 60) { p.x += Math.sin(yaw) * v / 60; p.z += Math.cos(yaw) * v / 60; if (!air) p.y = A.ground(p.x, p.z); A.update(1 / 60, p, yaw, Math.sin(yaw) * v, Math.cos(yaw) * v, air); }
    const a = yaw + +ang; G.eye = [p.x + Math.sin(a) * dist, p.y + +rise, p.z + Math.cos(a) * dist, p.x, p.y + (air ? 1 : 1.9), p.z, 44]; const t0 = performance.now(); for (let k = 0; k < 60; k++) A.update(0, p, yaw, 0, 0, air); const ms = (performance.now() - t0) / 60; G.player.place(-24, -20); G.draw(); g.show = 0; g.crouch = 0; return { ms: +ms.toFixed(3), tris: A.rig.mesh.geometry.index.count / 3, sail: A.sail.mesh.geometry.index.count / 3 };
  }, pose, +ang, +dist, +sec, rise);
  console.log(q, JSON.stringify(r)); files.push(`${dir}${out}_${i}.png`); await page.screenshot({ path: files.at(-1) });
}
console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close(); execFileSync('sh', ['tools/grid.sh', `${dir}${out}.png`, process.env.COLS || '3', '620', ...files]);
