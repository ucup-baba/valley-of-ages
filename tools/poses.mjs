// Pose sheet: drives the player into each state and photographs it from the side. node tools/poses.mjs out [names...]
import { open } from './shot.mjs';
import { mkdirSync } from 'node:fs';
const dir = process.env.OUT || 'shots/'; mkdirSync(dir, { recursive: true });
const [out, ...only] = process.argv.slice(2);
const { browser, page, errors, ready } = await open({ w: 480, h: 480 });
await ready(); await page.evaluate(() => { const e = document.querySelector('#ui'); if (e) e.style.display = 'none'; });
const cases = {
  idle: 'VOA.sim(1)', front: 'VOA.sim(1); window.ang=0.35; window.dd=1.5; window.hh=1.5', back: 'VOA.sim(1); window.ang=3.4', walk: 'VOA.sim(1.5,{x:0,y:.5})', run: 'VOA.sim(1.6,{x:0,y:1})', run2: 'VOA.sim(1.72,{x:0,y:1})', sprint: 'VOA.sim(1.55,{x:0,y:1,sprint:true})', sprint2: 'VOA.sim(1.64,{x:0,y:1,sprint:true})',
  jump: 'VOA.sim(1,{x:0,y:1});VOA.player.jump();VOA.sim(.25,{x:0,y:1})', fall: 'VOA.player.pos.y+=9;VOA.player.set("air");VOA.sim(.5,{x:0,y:1})', glide: 'VOA.player.pos.y+=25;VOA.player.set("air");VOA.player.openUmbrella();VOA.sim(1.8,{x:0,y:1})', dive: 'VOA.player.pos.y+=40;VOA.player.set("air");VOA.player.openUmbrella();VOA.sim(1.2,{x:0,y:1,sprint:true})',
  swim: 'VOA.player.place(-30,50);VOA.sim(1.3,{x:0,y:1})', crawl: 'VOA.player.place(-30,50);VOA.sim(2.6,{x:0,y:1})', tread: 'VOA.player.place(-30,50);VOA.sim(1.6)', boat: 'VOA.player.place(-30,50);VOA.sim(1);VOA.player.set("boat");VOA.sim(1.4,{x:0,y:1})',
  drop: 'VOA.player.pos.y+=16;VOA.player.set("air");VOA.sim(.85,{x:0,y:1})', slide: 'VOA.player.set("slide");VOA.player.human.feel("happy");VOA.sim(.12)', drink: 'VOA.player.act("drink",1.4);VOA.sim(.6)', wave: 'VOA.player.act("wave",1.4);VOA.sim(.6)',
  sit: 'VOA.player.sit({pos:VOA.player.pos.clone(),yaw:VOA.player.yaw,h:.45});VOA.sim(1)', kneel: 'VOA.player.act("kneel",1.4);VOA.sim(.7)', zip: 'VOA.player.ride({a:VOA.player.pos.clone().add({x:0,y:9,z:0}),b:VOA.player.pos.clone().add({x:0,y:3,z:-40})},2);VOA.sim(.6)', mantle: 'VOA.player.place(8,12,Math.PI);VOA.sim(.5,{x:0,y:1});VOA.player.jump();VOA.sim(.42,{x:0,y:1})',
};
for (const [n, js] of Object.entries(cases)) {
  if (only.length && !only.includes(n)) continue;
  await page.evaluate((js, face) => {
    VOA.paused = true; window.ang = 1.35; window.dd = 3.1; window.hh = 1.05; VOA.player.place(-14, -30, Math.PI); VOA.cam.snap(); VOA.cam.yaw = 0; (0, eval)(js);
    const p = VOA.player, c = VOA.r.camera, a = p.yaw + window.ang; c.fov = 40; const up = p.state === 'swim' || p.state === 'under' ? 1.4 : window.hh;
    c.position.set(p.pos.x + Math.sin(a) * window.dd, p.pos.y + up + .35, p.pos.z + Math.cos(a) * window.dd); c.lookAt(p.pos.x, p.pos.y + up - (window.dd < 2 ? 0 : .12), p.pos.z); if (face) { const V = VOA.dev.THREE.Vector3, e = p.human.eyes(new V()), f = p.human.facing(new V()), s = new V(f.z, 0, -f.x).normalize(); c.position.copy(e).addScaledVector(f, .95).addScaledVector(s, .42); c.up.set(0, 1, 0); c.fov = 32; c.lookAt(e.x, e.y - .02, e.z); } VOA.draw(); VOA.draw();
  }, js, !!process.env.FACE).catch((e) => errors.push(n + ': ' + e.message));
  await page.screenshot({ path: `${dir}${out}_${n}.png` });
}
// how far do planted feet drift? (metres, worst case over ten seconds at three speeds)
if (!only.length) console.log('foot slip', await page.evaluate(() => { const out = {}; for (const [n, s] of [['walk', { x: 0, y: .5 }], ['run', { x: 0, y: 1 }], ['sprint', { x: .15, y: 1, sprint: true }]]) { VOA.player.place(-40, -6, Math.PI / 2); VOA.cam.snap(); let worst = 0; const last = [null, null]; for (let i = 0; i < 240; i++) { VOA.sim(1 / 60 - 1e-6, { ...s }); const p = VOA.player, r = p.human.rig; for (const k of [0, 1]) { const f = p.biped.feet[k], a = p.human.root.localToWorld(r.bones[r.id[k ? 'footR' : 'footL']].position.clone()); const e = f.down && p.state === 'ground' ? a.distanceTo(f.a) : 0; if (i > 30) worst = Math.max(worst, e); } } out[n] = +worst.toFixed(3); } return JSON.stringify(out); }));
console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean');
await browser.close();
