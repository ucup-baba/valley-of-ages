// Rides the long neck from the ferns to the nest. node tools/ride.mjs out
import { open } from './shot.mjs';
import { execFileSync } from 'node:child_process';
const dir = process.env.OUT || 'shots/', out = process.argv[2] ?? 'ride', { browser, page, errors, ready } = await open({ w: 720, h: 420 }); await ready(); const files = [];
const snap = async (tag) => { await page.evaluate(() => { VOA.sim(0.02); VOA.draw(); }); files.push(`${dir}${out}_${files.length}.png`); await page.screenshot({ path: files.at(-1) }); console.log(tag); };
await page.evaluate(() => { VOA.paused = true; VOA.mode = 'play'; VOA.world.setEra(0); VOA.enterEra(0); const P = (window.P = VOA.player); P.place(47.2, 6.6, Math.PI); VOA.cam.snap(); VOA.sim(1); window.press = () => { VOA.dev.inp.tap('act'); VOA.sim(0.05); }; window.st = () => JSON.stringify({ ride: VOA.ride.st, p: P.state, act: VOA.dev.current()?.id, pos: P.pos.toArray().map((v) => +v.toFixed(1)), b: [VOA.cast.matriarch.pos.x, VOA.cast.matriarch.pos.z, VOA.cast.matriarch.yaw].map((v) => +v.toFixed(1)) }); });
const st = () => page.evaluate(() => st());
await page.evaluate(() => { press(); VOA.sim(2); }); await snap('picked ' + await st());
await page.evaluate(() => { press(); VOA.sim(1); }); console.log(await st());
console.log(await page.evaluate(() => { let t = 0; while (VOA.ride.st !== 'bow' && t < 40) { VOA.sim(0.2); t += 0.2; } VOA.sim(2.4); return 'bow after ' + t.toFixed(1) + ' ' + st(); })); await snap('bow');
console.log(await page.evaluate(() => { const h = VOA.cast.matriarch.q.crown.getWorldPosition(new VOA.dev.THREE.Vector3()); let t = 0; P.goTo(h.x, h.z, null, false, 1.8); while (P.goal && t < 8) { VOA.sim(0.1); t += 0.1; } P.goal = null; VOA.sim(0.3); const a = st(); press(); VOA.sim(2.5); return a + ' -> ' + st(); })); await snap('mounted');
console.log(await page.evaluate(() => { let t = 0; const b = VOA.cast.matriarch, pts = [[50, 0], [54, -8], [58, -17], [61, -25], [62, -30]]; for (const [x, z] of pts) { while (Math.hypot(b.pos.x - x, b.pos.z - z) > 4 && VOA.ride.st === 'ride' && t < 70) { const a = Math.atan2(x - b.pos.x, z - b.pos.z), y = VOA.cam.yaw; const wx = Math.sin(a), wz = Math.cos(a); VOA.sim(0.1, { x: Math.cos(y) * wx - Math.sin(y) * wz, y: -Math.sin(y) * wx - Math.cos(y) * wz }); t += 0.1; } if (VOA.ride.st !== 'ride') break; if (x === 54) window.mid = 1; } return 'rode ' + t.toFixed(1) + ' ' + st(); })); await snap('near');
console.log(await page.evaluate(() => { let t = 0; while (VOA.ride.st !== 'top' && t < 40) { VOA.sim(0.2); t += 0.2; } VOA.sim(4); return 'top after ' + t.toFixed(1) + ' ' + st(); })); await snap('top');
await page.evaluate(() => { VOA.eye = [90, 26, -8, 62, 20, -40, 50]; }); await snap('from afar'); await page.evaluate(() => { VOA.eye = null; });
console.log(await page.evaluate(() => { press(); VOA.sim(1.4); return st(); })); await snap('on the nest');
const there = await page.evaluate(() => { VOA.sim(8); return { st: st(), ok: P.state === 'ground' && P.pos.y > VOA.terrain.h(62, -44) + 20 && VOA.ride.st === 'free' }; }); console.log(there.st, there.ok ? 'all right: stands on the nest, and she has gone her own way' : 'BAD');
console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close(); execFileSync('sh', ['tools/grid.sh', `${dir}${out}.png`, '3', '620', ...files]); process.exit(errors.length || !there.ok ? 1 : 0);
