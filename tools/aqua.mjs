// One of everything that swims, out of the water and turned about. node tools/aqua.mjs out id[:view[:size]] ...   views: side front top far under; env ERA, W, H, COLS
import { open } from './shot.mjs';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const dir = process.env.OUT || 'shots/'; mkdirSync(dir, { recursive: true }); const [out, ...list] = process.argv.slice(2), W = +(process.env.W || 600), H = +(process.env.H || 380);
const { browser, page, errors, ready } = await open({ w: W, h: H }); await ready(); const files = [];
await page.evaluate((e) => { document.querySelector('#ui').style.display = 'none'; VOA.paused = true; VOA.setEra(e); VOA.mode = 'play'; VOA.player.place(3, 5, 0); }, +(process.env.ERA || 2));
for (const [i, q] of list.entries()) {
  const [id, view = 'side', zoom = '1'] = q.split(':');
  const r = await page.evaluate((id, view, zoom) => {
    const { Swarm, bodyOf } = VOA.dev, t0 = performance.now(), b = bodyOf(id), ms = performance.now() - t0; VOA.dev.last?.group.removeFromParent(); const s = (VOA.dev.last = new Swarm(b, 4, { value: 1 })); VOA.r.scene.add(s.group);
    const L = b.L, x = 0, y = 46, z = -20, far = view === 'far', wet = view === 'under'; s.begin(); const P = wet ? [-20, VOA.dev.U.uWater.value - 2.4, 54] : [x, y, z];
    s.add(far, ...P, 1, wet ? 1.3 : 0, 0, 0, 0, 0.9, 1, [1, 1, 1]); s.end(); const d = L * 1.62 / zoom, A = { side: [d, L * 0.06, 0.02 * L], far: [d, L * 0.06, 0.02 * L], front: [d * 0.55, d * 0.16, d * 0.80], top: [d * 0.25, d * 0.95, -0.1 * L], back: [d * 0.6, d * 0.3, -d * 0.7], below: [d * 0.6, -d * 0.6, d * 0.4], under: [d * 0.95, d * 0.1, -d * 0.35] }[view];
    VOA.eye = [P[0] + A[0], P[1] + A[1], P[2] + A[2], P[0], P[1], P[2], 40]; VOA.draw(); VOA.draw(); return `${id} ${view} near ${b.near.index.count / 3} far ${b.far.index.count / 3} triangles, ${ms.toFixed(0)} ms`;
  }, id, view, +zoom);
  console.log(r); files.push(`${dir}${out}_${i}.png`); await page.screenshot({ path: files.at(-1) });
}
console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close(); execFileSync('sh', ['tools/grid.sh', `${dir}${out}.png`, process.env.COLS || '3', String(W), ...files]);
