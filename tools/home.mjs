// The afternoon with eleven minutes more in it, picture by picture.
//   node tools/home.mjs <out-prefix> <card 0-7>[,<card>…] [frames per picture] [w h] [id|en]
//   node tools/home.mjs play            the whole of it at full length, and what is left afterwards; `skip` leaves at every card in turn
import { open } from './shot.mjs';
const [out, which = '0,1,2,3,4,5,6,7', n = '6', w = '800', h = '450', lang = 'id'] = process.argv.slice(2), { browser, page, errors, ready } = await open({ w: +w, h: +h }); await ready();
const won = () => page.evaluate((lang) => { const V = VOA; V.paused = true; V.setSetting('lang', lang); for (const [k, v] of [['ended', true], ['wax2', true]]) V.setFlag(k, v); delete V.save.f.homed; V.save.visited = [0, 1, 2, 3, 4, 5]; V.save.said.push('tower.in', 't.towerIn', 't.towerHere', 't.towerGo'); V.climb.make(true); V.climb.keep({ seen: true, seed: 7, at: 12, best: 11, won: 1 }); V.setEra(2); V.climb.settle(); V.player.place(-38, -12, 2.4); V.cam.snap(); V.sim(0.4); }, lang);
const left = () => page.evaluate(() => { const V = VOA, P = V.player, n = V.cast.people.penhallow, k = V.climb; return { mode: V.mode, on: V.ending.on, homed: V.save.f.homed, at: k.where, top: V.tower.top, minute: V.tower.minute, owing: k.owing, flock: k.trial.minutes.list.length, posed: k.posed, me: P.pos.toArray().map((v) => +v.toFixed(1)), frozen: P.frozen, pen: n.pos.toArray().map((v) => +v.toFixed(1)), seat: n.seat, part: !!n.part || !!P.part, fade: +V.r.fx.fade.value.toFixed(2), goal: V.story.goal?.key, sun: V.dev.U.uSunDir.value.toArray().map((v) => +v.toFixed(3)), guest: !!V.giants.guest, free: V.brolly.able, feast: V.world.eras[2].when.feast?.() }; });
if (out === 'play' || out === 'skip') {
  await won(); if (out === 'play') { const r = await page.evaluate(() => { const V = VOA; V.ending.start('home'); let t = 0; const cards = []; let i = -2; while (V.ending.on && t < 120) { V.sim(0.1); t += 0.1; if (V.ending.at !== i) { i = V.ending.at; cards.push([i, +t.toFixed(1)]); } } V.sim(1.5); return { t: +t.toFixed(1), cards }; }); console.log(JSON.stringify(r)); console.log(JSON.stringify(await left())); }
  else for (let i = 0; i < 8; i++) { await won(); await page.evaluate((i) => { const V = VOA; V.ending.start('home'); V.ending.i = i - 1; V.ending.next(); V.sim(0.9 + (i === 6 ? 6 : 1.6)); V.ending.finish(); V.sim(2.5); }, i); const s = await left(); console.log(i, JSON.stringify(s)); }
} else {
  await won(); for (const c of which.split(',').map(Number)) {
    const views = await page.evaluate((c) => { const V = VOA, E = V.ending; if (!E.on) E.start('home'); E.i = c - 1; E.next(); V.sim(0.45); return E.q[c].v.map((v) => v.sec); }, c); let k = 0; const sec = views.reduce((a, b) => a + b, 0), step = (sec - 0.6) / (+n - 1);
    for (let f = 0; f < +n; f++) { await page.evaluate((dt, first) => { const V = VOA; if (!first) V.sim(dt); V.draw(); }, step, f === 0); await page.screenshot({ path: `${out}${c}_${String(k++).padStart(2, '0')}.jpg`, quality: 88, type: 'jpeg' }); }
  }
}
console.log([...new Set(errors)].slice(0, 6).join('\n') || 'console clean'); await browser.close();
