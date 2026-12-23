// What water does: the umbrella as a boat, swimming, wading, splashes. node tools/water.mjs out [names...]   env PLAIN=1 as on a phone, W H
import { open } from './shot.mjs';
import { mkdirSync } from 'node:fs';
const dir = process.env.OUT || 'shots/'; mkdirSync(dir, { recursive: true });
const [out, ...only] = process.argv.slice(2), W = +(process.env.W || 640), H = +(process.env.H || 480);
const { browser, page, errors, ready } = await open({ w: W, h: H }); await ready();
await page.evaluate((plain) => { document.querySelector('#ui').style.display = 'none'; VOA.paused = true; if (plain) VOA.r.water.fancy(VOA.r.q.fancyWater = false); }, !!process.env.PLAIN);
const boat = (sec, s = '{x:0,y:1}') => `P.place(-30,50);VOA.cam.snap();VOA.cam.yaw=0;VOA.sim(.6);P.set('boat');VOA.sim(${sec},${s})`;
// name: what to do; where the camera is: angle from the front, distance, height, look height, fov
const cases = {
  side: [boat(2.6), 1.45, 3.4, 1.0, 0.35], tq: [boat(3.05), 0.6, 3.3, 1.5, 0.35], back: [boat(3.4), 3.3, 4.6, 2.2, 0.4], top: [boat(2.9), 2.5, 2.6, 3.2, 0.1], rest: [boat(3, 'null'), 0.5, 3.0, 1.2, 0.35], restback: [boat(2.2, 'null'), 2.7, 3.0, 1.7, 0.3], turn: [boat(2.4) + ';VOA.sim(1.1,{x:1,y:.2})', 3.0, 5, 2.6, 0.3], far: [boat(5.2), 3.14, 8, 4.5, 0.2],
  in1: [boat(.08, 'null'), 1.2, 3.6, 1.2, 0.3], in2: [boat(.2, 'null'), 1.2, 3.6, 1.2, 0.3], in3: [boat(.36, 'null'), 1.2, 3.6, 1.2, 0.3],
  swim: ['P.place(-31,40);VOA.cam.snap();VOA.cam.yaw=0;VOA.sim(1.3,{x:0,y:.5})', 1.3, 3.4, 2.2, 1.35], crawl: ['P.place(-31,42);VOA.cam.snap();VOA.cam.yaw=0;VOA.sim(3.1,{x:0,y:1})', 1.0, 3.4, 2.4, 1.3], tread: ['P.place(-31,40);VOA.sim(1.7)', 0.5, 2.8, 2.0, 1.45], under: ['P.place(-31,42);VOA.cam.snap();VOA.cam.yaw=0;VOA.sim(1);VOA.sim(1.2,{x:0,y:1,sprint:true})', 1.4, 3.0, 0.8, 0.4],
  splash2: ['P.place(-31,40,0);P.pos.y=7;P.set("air");P.vel.y=-7;for(let i=0;i<200&&P.state!=="swim";i++)VOA.sim(1/60-1e-6);VOA.sim(.45)', 1.2, 4.2, 2.6, 1.6],
  splash: ['P.place(-31,40,0);P.pos.y=4;P.set("air");P.vel.y=-4;for(let i=0;i<200&&P.state!=="swim";i++)VOA.sim(1/60-1e-6);VOA.sim(.2)', 1.2, 4.2, 2.2, 1.3], wade: [`{let b=null;for(let a=0;a<6.28;a+=.05)for(let r=20;r<40;r+=.25){const x=-30+Math.sin(a)*r,z=54+Math.cos(a)*r,d=VOA.dev.U.uWater.value-VOA.terrain.h(x,z);if(!b&&d>.42&&d<.5&&Math.hypot(x,z)<60)b=[x,z,a];}P.place(b[0],b[1],b[2]+1.57);VOA.cam.snap();VOA.sim(1.1,{x:0,y:.6})}`, 1.2, 3.6, 1.5, 0.7], drip: ['P.place(-30,50);VOA.sim(.5);P.place(3,5,2);VOA.sim(1.4)', 0.6, 2.9, 1.3, 0.8],
};
for (const [n, [js, a, d, hh, look]] of Object.entries(cases)) {
  if (only.length && !only.includes(n)) continue;
  const r = await page.evaluate((js, a, d, hh, look) => { const P = VOA.player; VOA.wet?.reset(); (0, eval)('window.P=VOA.player;' + js); const q = P.yaw + a, p = P.pos; VOA.eye = [p.x + Math.sin(q) * d, p.y + hh, p.z + Math.cos(q) * d, p.x, p.y + look, p.z, 40]; VOA.draw(); VOA.draw(); return `${P.state} speed ${P.spd.toFixed(2)} y ${(p.y - VOA.dev.U.uWater.value).toFixed(3)} hull ${[...VOA.r.water.mat.uniforms.uHull.value].map((v) => v.toFixed(2))}`; }, js, a, d, hh, look).catch((e) => (errors.push(n + ': ' + e.message), 'failed'));
  await page.screenshot({ path: `${dir}${out}_${n}.png` }); console.log(n, r);
}
console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close();
