// Two people in one valley: what each of them sees of the other.
//   node tools/duo.mjs look          standing, walking, umbrella, swinging, water, boat
import { meet, PHONE } from './pair.mjs';
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), OUT = process.env.OUT ?? 'shots/', mode = process.argv[2] ?? 'look', phone = process.argv.includes('phone'), size = phone ? PHONE : { w: 960, h: 600 };
const T = await meet({ host: size, guest: size }), { host, guest } = T, both = (f, ...a) => Promise.all([host.evaluate(f, ...a), guest.evaluate(f, ...a)]);
/** Both look at the same place from the same side. */
const eye = (e) => both((e) => { VOA.eye = e; }, e), shot = async (n) => { await both(() => { VOA.draw(); VOA.draw(); }); await Promise.all([host.screenshot({ path: `${OUT}duo-${n}-h.png` }), guest.screenshot({ path: `${OUT}duo-${n}-g.png` })]); };
const go = (p, s) => p.evaluate((s) => { VOA.dev.inp.script = s; }, s), where = () => both(() => { const a = VOA.player.pos, b = VOA.both.friend?.pos; return JSON.stringify({ me: [a.x, a.y, a.z].map((v) => +v.toFixed(2)), other: b && [b.x, b.y, b.z].map((v) => +v.toFixed(2)), st: VOA.player.state, os: VOA.both.friend?.state, era: VOA.era, age: +(VOA.both.friend?.age ?? 9).toFixed(3) }); });
const near = async (dx = 0, dz = 0, dy = 0) => { const [x, y, z] = await host.evaluate(() => { const p = VOA.player.pos, o = VOA.both.friend.pos; return [(p.x + o.x) / 2, (p.y + o.y) / 2, (p.z + o.z) / 2]; }); await eye([x + 2.9 + dx, y + 1.5 + dy, z + 2.9 + dz, x, y + 0.95, z, 42]); };
if (mode === 'look') {
  await nap(1500); console.log(await where()); await near(); await nap(300); await shot('1stand');
  await go(host, { x: 0, y: 1 }); await go(guest, { x: 0, y: 1, sprint: true }); await nap(900); await near(); await shot('2walk'); await nap(100); await go(host, null); await go(guest, null); console.log(await where());
  await both(() => { VOA.player.place(-6 + (VOA.dev.party.host ? 0 : 1.7), 8, 0.4); }); await nap(700); await both(() => VOA.dev.inp.tap('attack')); await nap(160); await near(); await shot('3swing'); await nap(900);
  await both(() => { VOA.dev.inp.tap('jump'); VOA.dev.inp.src.kb.jump = true; }); await nap(620); await near(0, 0, 0.6); await shot('4air'); await both(() => { VOA.dev.inp.src.kb.jump = false; }); await nap(1400);
  console.log(await where());
}
if (mode === 'water') {
  // swimming, and each in an umbrella of their own
  const W = await host.evaluate(() => VOA.dev.U.uWater.value), over = async (r = 3.4, h = 1.7, a = 0.8) => { const [x, z] = await host.evaluate(() => { const p = VOA.player.pos, o = VOA.both.friend.pos; return [(p.x + o.x) / 2, (p.z + o.z) / 2]; }); await eye([x + r * Math.cos(a), W + h, z + r * Math.sin(a), x, W + 0.25, z, 46]); };
  await both(() => { const h = VOA.dev.party.host; VOA.player.place(-30 + (h ? 0 : 1.6), 46, 0); VOA.player.pos.y = VOA.dev.U.uWater.value - 0.6; }); await nap(900); await over(); await shot('5swim'); await go(host, { x: 0, y: 0.8 }); await go(guest, { x: 0, y: 0.8 }); await nap(900); await over(4.4, 2.2); await shot('6stroke'); await go(host, null); await go(guest, null); await nap(500);
  await both(() => { VOA.dev.inp.tap('jump'); }); await nap(1700); console.log(await where()); await over(4.4, 1.6); await shot('7boat'); await over(3.6, 4.4, 2.2); await shot('8above');
}
if (mode === 'trip') {
  await both(() => { VOA.save.shards.splice(0, 9, 0, 1, 2, 3, 4); VOA.machine.setShards(VOA.save.shards); }); await nap(300); const drive = process.argv[3] === 'guest' ? guest : host, other = drive === host ? guest : host; await other.evaluate(() => VOA.player.place(-14, 12, 1)); await drive.evaluate(() => { VOA.eye = null; VOA.dev.actById('board').run(); }); await other.evaluate(() => { VOA.eye = null; }); await nap(1600); await shot('a-sit'); await drive.evaluate(() => VOA.travel.go(4)); await nap(1300); await shot('b-off'); console.log(await where()); await nap(1300); await shot('c-way'); await nap(1200); await both(() => { const p = VOA.machine.group.position; VOA.eye = [p.x + 3.4, p.y + 2.0, p.z + 0.4, p.x, p.y + 1.1, p.z, 44]; }); await shot('d-close');
  for (let i = 0; i < 60; i++) { if (await other.evaluate(() => VOA.era === 4 && !VOA.travel.moving)) break; await nap(200); } await both(() => { VOA.eye = null; }); await nap(500); await shot('e-there'); await nap(1800); console.log(await where()); await shot('f-down'); await drive.evaluate(() => VOA.travel.leave()); await nap(1600); await shot('g-out'); console.log(await where(), await both(() => JSON.stringify([VOA.mode, VOA.save.era, VOA.save.visited])));
}
if (mode === 'marks') {
  await both(() => { VOA.eye = null; }); await guest.evaluate(() => VOA.player.place(14, 34, 2)); await host.evaluate(() => { VOA.player.place(4, 10, 0); VOA.cam.yaw = Math.PI; VOA.cam.snap(); }); await guest.evaluate(() => { VOA.cam.yaw = 1.2; VOA.cam.snap(); }); await nap(1500); await shot('m1'); await host.evaluate(() => { VOA.cam.yaw = 0.4; }); await nap(900); await shot('m2'); await both(() => { VOA.dev.inp.tap('map'); }); await nap(1500); await shot('m3'); console.log(await both(() => JSON.stringify([document.querySelector('.buddy').className, document.querySelector('.buddy').textContent, VOA.paused])));
}
/** What each of them hears of the other. */
const listen = () => both(() => { VOA.heard = []; if (!VOA.ears) { VOA.ears = true; VOA.dev.on('echo', (k, a) => VOA.heard.push([k, ...a].join(' '))); } }), heard = async (w) => { const [h, g] = await both(() => VOA.heard.splice(0).join(' | ')); console.log(w, '\n   host hears:', h, '\n   guest hears:', g); };
if (mode === 'noise') {
  await listen(); await both(() => { VOA.player.place(-6 + (VOA.dev.party.host ? 0 : 1.9), 8, 0.4); }); await nap(400); await both(() => VOA.dev.inp.tap('attack')); await nap(260); await both(() => VOA.dev.inp.tap('attack')); await nap(300); await both(() => VOA.dev.inp.tap('attack')); await nap(330); await near(); await shot('n1'); await nap(700); await heard('blows'); // three blows
  await host.evaluate(() => { VOA.dev.inp.tap('jump'); }); await nap(260); await host.evaluate(() => { VOA.dev.inp.tap('attack'); }); await nap(120); await guest.evaluate(() => { VOA.dev.inp.tap('jump'); VOA.dev.inp.src.kb.jump = true; }); await nap(700); await guest.evaluate(() => { VOA.dev.inp.src.kb.jump = false; }); await nap(900); await heard('jumps');
  await both(() => VOA.setEra(1)); await nap(800); await host.evaluate(() => { VOA.player.place(6, 40, 0); VOA.player.carry('torch'); VOA.fire.k = 1; }); await guest.evaluate(() => { VOA.player.place(7.7, 40, 0); }); await nap(1300); await near(); await shot('n2'); console.log('wind', await both(() => VOA.fire.phase.toFixed(2)), 'torch over there', await guest.evaluate(() => VOA.both.friend.wick.lamp.k.toFixed(2)));
}
if (mode === 'floors') {
  await host.evaluate(() => { const b = VOA.eras[2].balloon; VOA.player.place(b.x, b.z, 0); VOA.player.pos.y = b.y0 + b.y + 0.14; }); await nap(300); await guest.evaluate(() => { const b = VOA.eras[2].balloon; VOA.player.place(b.x + 0.5, b.z + 0.2, 2); VOA.player.pos.y = b.y0 + b.y + 0.14; }); await nap(9000); await near(0, 0, 0.4); await shot('f1'); console.log('balloon', await both(() => { const b = VOA.eras[2].balloon, f = VOA.both.friend; return [b.up, b.y, VOA.player.pos.y - b.col.y1, f.pos.y - b.col.y1, f.dy].map((v) => v.toFixed(3)).join(' '); }));
  await both(() => { VOA.save.f.planted = true; VOA.setEra(3); }); await nap(900); await host.evaluate(() => { VOA.dev.actById('swing').run(); }); await guest.evaluate(() => { const s = VOA.eras[3].swing.position; VOA.player.place(s.x + 2.2, s.z + 0.4, -1.4); }); await nap(300); await host.evaluate(() => { VOA.dev.inp.script = { x: 0, y: 1 }; }); await nap(7000);
  for (let i = 0; i < 4; i++) { await nap(230); console.log('swing', await both(() => { const s = VOA.eras[3].swing, f = VOA.both.friend, p = VOA.player.pos; return [s.rotation.x, p.z - s.position.z, f.pos.z - s.position.z, s.position.y - f.pos.y].map((v) => v.toFixed(3)).join(' ') + (VOA.swung ? ' swung' : ''); })); } await eye(await host.evaluate(() => { const s = VOA.eras[3].swing.position; return [s.x + 6.5, s.y - 3.4, s.z + 2.5, s.x, s.y - 4.4, s.z, 48]; })); await shot('f2');
}
if (mode === 'herd') { // the same animals and people in the same places
  for (const e of [2, 0, 1, 4]) { await both((e) => VOA.setEra(e), e); await nap(3500); const [a, b] = await both(() => VOA.cast.movers(VOA.era).map((m) => [m.id ?? m.q?.kind ?? m.constructor.name, m.pos.x, m.pos.z, m.yaw, m.v ?? 0])); let far = 0, who = ''; a.forEach((q, i) => { const d = Math.hypot(q[1] - b[i][1], q[2] - b[i][2]); if (d > far) { far = d; who = q[0]; } }); console.log('age', e, a.length, 'of them; furthest apart', far.toFixed(2), who, '; moving', a.filter((q) => q[4] > 0.1).length); }
}
await T.done();
