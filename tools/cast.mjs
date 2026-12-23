// The cast on a stand, in one light. node tools/cast.mjs out "id:view[:key=val,...]" ... ; views: front tq side back head face htq hback ; ids: merryn penhallow ... seven, or "all". keys: mood talk eyes(look x) w h
// ERA=2 T=460 COLS=4 node tools/cast.mjs before all:tq all:htq
import { open } from './shot.mjs';
import { execFileSync } from 'node:child_process';
const [out, ...list] = process.argv.slice(2), W = +(process.env.W || 420), H = +(process.env.H || 520), ALL = ['merryn', 'penhallow', 'trubshaw', 'hazel', 'wren', 'seven', 'jory', 'ila', 'pennalo'], dir = process.env.OUT || 'shots/';
const jobs = list.flatMap((a) => { const [id, view = 'tq', kv = ''] = a.split(':'), o = Object.fromEntries(kv.split(',').filter(Boolean).map((q) => { const [k, v] = q.split('='); return [k, isNaN(+v) ? v : +v]; })); return (id === 'all' ? ALL : [id]).map((i) => ({ id: i, view, o })); });
const { browser, page, errors, ready } = await open({ w: W, h: H, dpr: +(process.env.DPR || 1) }); await ready();
await page.evaluate((era) => { VOA.paused = true; VOA.mode = 'play'; if (era !== VOA.era) { VOA.world.setEra(era); VOA.enterEra(era); } document.querySelectorAll('.ui,#ui').forEach((e) => (e.style.display = 'none')); VOA.player.place(14, 44, 0); VOA.sim(0.3); window.made = {}; }, +(process.env.ERA || 2));
const files = [];
for (const [i, j] of jobs.entries()) {
  const r = await page.evaluate((j) => {
    const D = VOA.dev, V = D.THREE.Vector3, P = new V(+(j.o.x ?? -14), 0, +(j.o.z ?? -30)); P.y = D.groundAt(P.x, P.z, 60).y; for (const m of Object.values(window.made)) m.root.visible = false; VOA.player.human.root.visible = VOA.player.umb.group.visible = false; for (const n of Object.values(VOA.cast.people)) n.root.visible = false;
    let a = window.made[j.id]; const rob = j.id === 'seven'; if (!a) { a = window.made[j.id] = rob ? new D.Robot() : new D.Human(j.id === 'merryn' ? D.MERRYN : D.LOOKS[j.id], 3); VOA.r.show(a.root, { shadow: 'dynamic' }); VOA.r.scene.add(a.root); } a.root.visible = true; const yaw = +(j.o.yaw ?? 0.35); a.yaw = yaw; const s = rob ? 1 : a.scale, k = rob ? 1.45 : (a.L.head ?? 1);
    if (!rob) { D.easy(a.goal, 1.2); a.goal.headY = 0; for (const [k, v] of Object.entries(j.o)) if (k.startsWith('p_')) { const n = k.slice(2); if (a.goal[n]?.set) a.goal[n].set(...String(v).split('/').map(Number)); else a.goal[n] = +v; } a.wind?.set?.(j.o.wind ?? 0.5, 0, 0.3); } a.brow = 0; a.feel(j.o.mood ?? 'calm'); a.talk = j.o.talk ?? 0; if (j.o.eyes != null && a.gaze) a.gaze.set(j.o.eyes, 0);
    for (let n = 0; n < (j.o.n ?? 90); n++) { VOA.time += 1 / 60; if (a.blinkT != null) a.blinkT = j.o.blink ? 0.05 : 2; a.update(1 / 60, P, 20); }
    const h = rob ? 1.95 : 1.86 * s, v = j.view, head = v.startsWith('h') || v === 'face', ang = { front: 0, tq: 0.6, side: 1.57, back: 3.14, head: 0, face: 0.12, htq: 0.62, hside: 1.57, hback: 2.7 }[v] ?? 0.6, hy = rob ? 1.6 : (1.56 + 0.075 * k) * s, d = head ? (v === 'face' ? 0.78 : 1.12) * (0.45 + 0.55 * s * k) : (h / 1.86) * 3.3, y = head ? hy : h * 0.5; if (rob && head) y;
    const A = yaw + (j.o.a ?? ang), dd = d * (j.o.d ?? 1); VOA.eye = [P.x + Math.sin(A) * dd, P.y + y + (j.o.h ?? (head ? 0.02 : 0.25)), P.z + Math.cos(A) * dd, P.x, P.y + y + (j.o.up ?? 0), P.z, 36]; VOA.draw(); VOA.draw(); return a.rig ? a.rig.mesh.geometry.index.count / 3 : 0;
  }, j).catch((e) => 'ERR ' + e.message);
  files.push(`${dir}${out}_${i}.png`); await page.screenshot({ path: files.at(-1) }); if (process.env.V || typeof r === 'string') console.log(j.id, j.view, r);
}
console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close(); execFileSync('sh', ['tools/grid.sh', `${dir}${out}.png`, process.env.COLS || '5', process.env.T || '360', ...files]);
