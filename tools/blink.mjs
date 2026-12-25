// Does anything big flash more than three times a second? Some people's heads cannot take that, so nothing may (WCAG 2.3.1, a quarter of the picture being "big").
//   node tools/blink.mjs trips            every length of journey, both ways, and the lever held down
//   node tools/blink.mjs 0 [intro,last,…] a giant waking and going down, losing its temper (phase), or any of its tricks by name; "all" for the lot
//   node tools/blink.mjs clock [reveal,up,down,grow,home,ride<floor>,floor<floor>,<trick of the bird>…]   the same for the clock over the lake; "rides", "floors" and "bird" for all of those
import { open } from './shot.mjs';
const [what = 'trips', list = 'intro,last'] = process.argv.slice(2), { browser, page, errors, ready } = await open({ w: 480, h: 240 }); await ready(); let bad = 0;
await page.evaluate(() => {
  const G = VOA, W = 96, H = 48, x = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true }), n = W * H, view = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]; x.imageSmoothingQuality = 'high'; G.paused = true; G.setSetting('quality', 'high'); document.querySelector('#ui').style.display = 'none';
  const lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4)), sum = (l) => l.reduce((a, b) => a + b, 0);
  /** Goes on for so long, or until it is over, and says how many flashes there were in the worst second, and when. A place has turned once it has gained or lost a tenth of full brightness; the picture has, once a quarter of its places have within five pictures, and few the other way: that would only be something going past. */
  window.watch = (sec, step, over = () => false) => {
    const lo = new Float32Array(n).fill(9), hi = new Float32Array(n).fill(-9), way = new Int8Array(n), up = [0, 0, 0, 0, 0], dn = [0, 0, 0, 0, 0], turns = []; let s = 0, i = 0; for (; i < sec * 60 && !over(); i++) {
      step?.(i / 60); G.sim(1 / 60, null, 1 / 60); G.draw(); x.drawImage(view, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data; let u = 0, v = 0;
      for (let k = 0; k < n; k++) { const L = 0.2126 * lin[d[k * 4]] + 0.7152 * lin[d[k * 4 + 1]] + 0.0722 * lin[d[k * 4 + 2]]; if (L > hi[k]) hi[k] = L; if (L < lo[k]) lo[k] = L; if (way[k] !== 1 && L - lo[k] >= 0.1 && lo[k] < 0.8) { way[k] = 1; lo[k] = hi[k] = L; u++; } else if (way[k] !== -1 && hi[k] - L >= 0.1 && L < 0.8) { way[k] = -1; lo[k] = hi[k] = L; v++; } }
      up[i % 5] = i ? u : 0; dn[i % 5] = i ? v : 0; const a = sum(up), b = sum(dn); if (a >= n / 4 && a > 2 * b && s !== 1) { s = 1; turns.push(i / 60); } else if (b >= n / 4 && b > 2 * a && s !== -1) { s = -1; turns.push(-i / 60); }
    }
    let most = 0, at = 0; const when = turns.map(Math.abs); when.forEach((t) => { const k = when.filter((q) => q >= t && q < t + 1).length / 2; if (k > most) { most = k; at = t; } }); return { most, at, sec: i / 60, turns: turns.filter((t) => Math.abs(t) >= at && Math.abs(t) < at + 1).map((t) => (t < 0 ? 'dark ' : 'light ') + Math.abs(t).toFixed(2)).join(', ') };
  };
});
const tell = (name, r) => { const ok = r.most <= 3; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'BAD '} ${name.padEnd(16)} ${r.most.toFixed(1)} flashes in the worst second${r.most ? ` (from ${r.at.toFixed(2)} s of ${r.sec.toFixed(1)})` : ''}${ok ? '' : ': ' + r.turns}`); };
if (what === 'trips') {
  await page.evaluate(() => { const G = VOA; G.save.shards.splice(0, 9, 0, 1, 2, 3, 4); G.machine.setShards([0, 1, 2, 3, 4]); G.setEra(0); G.travel.s = 0; G.player.place(3, 5, 3.6); G.cam.snap(); G.travel.board(); G.sim(1.5); });
  for (const i of list === 'intro,last' ? [1, 3, 0, 4, 5, 0, 2] : list.split(',').map(Number)) tell('to ' + ['the Giants', 'Winter', 'Home', 'the City', 'the Garden', 'the Shore'][i], await page.evaluate((i) => { VOA.travel.go(i); return watch(20, null, () => !VOA.travel.moving); }, i));
  if (list === 'intro,last') tell('by the lever', await page.evaluate(() => { const T = VOA.travel; const r = watch(9, () => { T.hold = 1; }); T.hold = 0; return r; }));
} else if (what === 'clock') {
  const L = { rides: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((f) => 'ride' + f), floors: [2, 4, 5, 6, 7, 8, 9, 10].map((f) => 'floor' + f), bird: ['intro', 'burst', 'cones', 'call', 'dive', 'peck', 'darts', 'gale', 'whirl', 'eleven', 'turn', 'eggs', 'phase', 'last'] };
  await page.evaluate(() => { const V = VOA, k = V.climb; V.setSetting('foes', 'on'); V.mode = 'play'; V.save.visited.splice(0, 9, 0, 1, 2, 3, 4, 5); V.setFlag('wax2', true); V.setFlag('ended', true); k.make(true); V.brolly.meet = () => 'miss'; V.save.said.push('tower.in');
    window.moor = (kept) => { k.reset(); k.keep({ seen: true, seed: 7, at: 1, best: 0, won: 0, ...kept }); k.settle(); if (V.era !== 2) V.setEra(2); V.travel.s = V.s = 2; const p = k.mooring; V.player.place(p.x, p.z, 0); V.cam.snap(); V.sim(0.4); }; window.up = (kept) => { if (k.where === 'on') return; moor(kept); k.ascend(); V.scene.skip(); V.sim(0.4); }; });
  for (const id of list === 'intro,last' ? ['reveal', 'up', 'down', ...L.rides, ...L.floors, ...L.bird, 'grow', 'home'] : list.split(',').flatMap((q) => L[q] ?? [q])) tell('clock ' + id, await page.evaluate((id) => {
    const V = VOA, k = V.climb, seen = () => !V.scene.on, n = +(/\d+$/.exec(id)?.[0] ?? 0);
    if (id === 'reveal') { delete V.save.f.tower; k.reset(); V.player.place(5, 9, 0); V.cam.snap(); for (let i = 0; i < 300 && !V.scene.on; i++) V.sim(0.1); return watch(40, null, seen); }
    if (id === 'up') { moor(); k.ascend(); return watch(25, null, seen); } if (id === 'down') { up(); if (k.phase !== 'rest') { k.trial.stop(); k.phase = 'rest'; } k.descend(); return watch(16, null, () => k.where === 'there'); }
    if (id.startsWith('ride')) { up({ at: n - 1 }); k.trial.stop(); k.haul(n - 1); V.scene.skip(); V.sim(0.5); k.haul(n); return watch(30, null, seen); }
    if (id.startsWith('floor')) { up({ at: n }); k.haul(n); V.scene.skip(); V.sim(1); return watch(16); }
    if (id === 'grow') { k.reset(); V.setFlag('homed', true); up({ at: 22, best: 21, won: 1 }); k.haul(22); V.scene.skip(); V.sim(1); k.trial.stop(); k.phase = 'rest'; k.next = 23; k.haul(23); return watch(40, null, seen); }
    if (id === 'home') { delete V.save.f.homed; moor({ at: 12, best: 11, won: 1 }); V.ending.start('home'); return watch(95, null, () => !V.ending.on); }
    if (!(k.where === 'on' && k.floor === 11 && k.bird)) { k.reset(); up({ at: 11, best: 10 }); k.haul(11); if (id === 'intro') { for (let i = 0; i < 400 && V.giants.guest?.st !== 'wake'; i++) V.sim(0.05); return watch(14, null, () => V.giants.guest.fighting); } V.scene.skip(); V.sim(1.3); } if (id === 'intro') return watch(0.1);
    const g = (window.g = V.giants.guest), T = V.tower, p = T.out(2, T.y, 6), c = T.out(0, T.y, -5); if (g.st === 'wake') { V.dev.inp.tap('attack'); V.sim(0.3); } V.giants.clear(); g.reset(); g.phase = 2; g.hp = id === 'phase' ? g.max * 0.6 : 1; g.ready(); g.set('stalk'); g.cool = 99; V.player.stand(p.x, p.z, T.y); V.player.frozen = false; g.pos.set(c.x, c.y, c.z); V.player.yaw = Math.atan2(c.x - p.x, c.z - p.z); V.cam.yaw = V.player.yaw + Math.PI; V.cam.snap(); V.sim(0.7);
    if (id === 'last') { g.finished(); V.sim(0.7); return watch(16, null, () => !V.giants.finale.on); } if (id === 'phase') { g.phase = 1; g.struck(g.parts[3], { dmg: g.hp - g.max * g.gates[1] + 1, dx: 0, dz: 1, push: 0, kind: 'light' }); return watch(9, null, () => g.st !== 'shift'); } g.last = id; g.set('act', g.tricks.find((t) => t.id === id).run()); return watch(9, null, () => g.st !== 'act');
  }, id));
} else {
  await page.evaluate((e) => { const G = VOA; G.setSetting('foes', 'on'); G.travel.s = e; G.setEra(e); G.s = e; G.mode = 'play'; G.giants.muster(); G.foes.muster(); G.brolly.meet = () => 'miss'; window.g = G.giants.here; const p = g.ahead(8); G.player.place(p.x, p.z, g.yaw + Math.PI); G.cam.snap(); G.sim(0.5); }, +what);
  const ids = list === 'all' ? ['intro', ...(await page.evaluate(() => g.tricks.map((t) => t.id))), 'phase', 'last'] : list.split(',');
  for (const id of ids) tell(`${what} ${id}`, await page.evaluate((id) => {
    const G = VOA; if (id === 'intro') { g.wake(); return watch(14, null, () => g.fighting); } if (!g.fighting) { g.ready(); g.begin(); } g.leave(); g.moor?.(); g.phase = 2; g.hp = id === 'phase' ? g.max * 0.6 : 1; g.pos.x = g.home.x; g.pos.z = g.home.z; g.yaw = g.home.yaw; const p = g.ahead(g.moor ? 14 : 8); G.player.place(p.x, p.z, g.yaw + Math.PI); G.cam.snap(); g.set('stalk'); g.cool = 99; G.sim(0.7);
    if (id === 'last') { g.finished(); G.sim(0.7); return watch(14, null, () => !G.giants.finale.on); } if (id === 'phase') { g.phase = 1; g.struck(g.parts[0], { dmg: g.hp - g.max / 3 + 1, dx: 0, dz: 1, push: 0, kind: 'light' }); return watch(9, null, () => g.st !== 'shift'); } g.last = id; g.set('act', g.tricks.find((t) => t.id === id).run()); return watch(9, null, () => g.st !== 'act');
  }, id));
}
console.log(errors.slice(0, 4).join('\n') || 'console clean'); await browser.close(); process.exit(bad ? 1 : 0);
