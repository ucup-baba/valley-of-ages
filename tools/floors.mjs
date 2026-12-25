// One floor of the tower, played by somebody with quick hands: node tools/floors.mjs out-prefix floor [on|gentle|off] [seconds between pictures] [how many] [w h] [skill 0..1]
// TRIES=5 node tools/floors.mjs - floor [mode] : no pictures, only how it goes, that many times
import { open } from './shot.mjs';
import { mkdirSync } from 'node:fs'; import { dirname } from 'node:path';
const [out, floor = '1', mode = 'on', gap = '2', count = '12', w = '960', h = '540', skill = '0.75'] = process.argv.slice(2); mkdirSync(dirname(out + 'x'), { recursive: true });
const { browser, page, errors, ready } = await open({ w: +w, h: +h, mobile: +w < 900 && process.env.TOUCH === '1' }); await ready(); const run = (f, ...a) => page.evaluate(f, ...a);
console.log(await run((floor, mode, skill) => {
  const V = window.VOA, k = V.climb; V.hold = true; V.paused = true; V.setFlag('ended', true); V.setSetting('foes', mode); k.make(true); V.save.said.push('tower.in'); if (floor > 11) V.setFlag('homed', true); k.keep({ seen: true, seed: 7, at: floor > 11 ? Math.floor((floor - 1) / 11) * 11 + 1 : floor, best: Math.max(0, floor - 1), won: floor > 11 ? 1 : 0 }); V.sim(0.2); const p = k.mooring; V.player.place(p.x, p.z, 0); V.cam.snap(); V.sim(0.3); k.ascend(); V.scene.skip(); V.sim(0.4);
  k.ride(floor); V.scene.skip(); let seed = 5; window.dice = (n) => { seed = 5 + n * 7919; }; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); window.LOG = [];
  /** Plays for a while. */
  window.play = (sec) => {
    for (let t = 0; t < sec; t += 0.1) {
      const P = V.player.pos, c = V.cam.yaw, s = { x: 0, y: 0, sprint: false, jump: false, attack: false, guard: false }, to = (dx, dz, m = 1) => { const l = Math.hypot(dx, dz) || 1; dx = (dx / l) * m; dz = (dz / l) * m; s.x = Math.cos(c) * dx - Math.sin(c) * dz; s.y = -Math.sin(c) * dx - Math.cos(c) * dz; }, foes = V.foes.here.filter((f) => f.solid), near = foes.slice().sort((a, b) => a.dist() - b.dist())[0];
      const tr = k.trial, hand = tr.perils?.find((q) => q.id === 'hand'), waves = V.giants.waves, loose = tr.loose?.q; if (loose) { to(loose.p.x - P.x, loose.p.z - P.z); s.sprint = true; } else if (near) { const d = near.dist(), danger = foes.find((f) => f.st === 'wind' && f.dur - f.t < 0.24 && f.dist() < 5) ?? foes.find((f) => f.st === 'strike' && f.dist() < 4); if (danger && rnd() < skill) s.guard = true; else if (d < 2.4) { s.attack = rnd() < 0.7; to(near.pos.x - P.x, near.pos.z - P.z, 0.4); } else to(near.pos.x - P.x, near.pos.z - P.z); }
      if (hand && hand.k >= 1) { const a = Math.atan2(P.x - V.tower.group.position.x, P.z - V.tower.group.position.z), l = Math.hypot(P.x - V.tower.group.position.x, P.z - V.tower.group.position.z), off = Math.atan2(Math.sin(a - hand.a), Math.cos(a - hand.a)) * hand.dir; if (off > 0 && off * l < 2.6 && l > 2.5) { s.jump = rnd() < skill; s.guard = false; } } for (const w of waves) { const l = Math.hypot(P.x - w.x, P.z - w.z); if (l > w.r && l - w.r < 2.2) { s.jump = rnd() < skill; s.guard = false; } }
      const z = V.giants.zones.find((q) => !q.done && q.fill > 0.45 && q.kind !== 'cone' && q.inside(P.x, P.z, 0.4)); if (z && !s.guard) { const y = z.yaw + Math.PI / 2; if (z.kind === 'lane') { const side = Math.sign((P.x - z.x) * Math.sin(y) + (P.z - z.z) * Math.cos(y)) || 1; to(Math.sin(y) * side, Math.cos(y) * side); s.sprint = true; s.attack = false; } else to(P.x - z.x, P.z - z.z); }
      V.sim(0.1, s, 1 / 60); if (k.phase === 'rest' && tr.done) return 'done';
    }
    return '';
  }; V.dev.on('ouch', (_at, f) => window.LOG.push('ouch:' + (f?.k ? f.k.id + (f.boss ? '!' : '') : (f?.id ?? '?')))); V.dev.on('sitdown', () => window.LOG.push('sitdown')); return `${k.where} ${k.phase} floor ${k.floor} era ${V.era} foes ${tr(k)}`; function tr(k) { return `${k.trial.all} calm ${k.trial.calm}`; }
}, +floor, mode, +skill));
const tries = +(process.env.TRIES ?? 0); if (tries) { let won = 0; for (let n = 0; n < tries; n++) {
  const r = await run((n, floor) => { const V = window.VOA, k = V.climb, T = k.trial; window.LOG.length = 0; window.dice(n); V.brolly.refill?.(); k.next = floor; k.ride(floor); V.scene.skip(); let t = 0; while (t < 150 && k.phase !== 'rest') { window.play(1); t++; } const l = window.LOG, ow = {}; for (const x of l) if (x.startsWith('ouch')) ow[x.slice(5)] = (ow[x.slice(5)] ?? 0) + 1; const res = { won: T.done === T.all && !l.includes('sitdown'), t, done: `${T.done}/${T.all}`, cups: V.brolly.cups, ow, rest: k.phase, next: k.next }; V.sim(7); return res; }, n, +floor); if (r.won) won++; console.log(`floor ${floor} try ${n}: ${r.won ? 'won ' : 'lost'} after ${r.t} s, ${r.done}, cups ${r.cups}, hits ${JSON.stringify(r.ow)}, ${r.rest}, next ${r.next}`);
} console.log(`floor ${floor} ${mode}: ${won} of ${tries}`); console.log(errors.length ? errors.slice(0, 12).join('\n') : 'console clean'); await browser.close(); process.exit(0); }
let t = 0; for (let i = 0; i < +count; i++) {
  const r = await run((gap) => { const V = window.VOA, end = window.play(gap); V.draw(); const k = V.climb, T = k.trial, l = window.LOG; return `${k.where}/${k.phase} floor ${k.floor} done ${T.done}/${T.all} up ${V.foes.here.filter((f) => !f.out).map((f) => f.k.id[0] + (f.boss ? '!' : '') + ':' + f.st + (f.ghostly ? '~' : '')).join(' ')} cups ${V.brolly.cups} ow ${l.filter((x) => x.startsWith('ouch')).length} tea ${l.filter((x) => x === 'sitdown').length} minutes ${T.minutes.list.map((q) => q.st[0]).join('')} next ${k.next}${end ? ' DONE' : ''}`; }, +gap); t += +gap;
  await page.screenshot({ path: `${out}${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 82 }); console.log(t.toFixed(1), r);
}
console.log(errors.length ? errors.slice(0, 12).join('\n') : 'console clean'); await browser.close();
