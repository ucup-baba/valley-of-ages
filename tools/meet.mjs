// Visits people and animals where they live. node tools/meet.mjs out "id[:angle[:dist[:sec[:flagsJson]]]]" ... ; id is a person, or list.index such as deer.0, or cat/dog/calf/matriarch
import { open } from './shot.mjs';
import { execFileSync } from 'node:child_process';
const [out, ...list] = process.argv.slice(2), { browser, page, errors, ready } = await open({ w: +(process.env.W || 560), h: +(process.env.H || 420) }); await ready(); const files = [];
console.log(await page.evaluate(() => 'cast built in ' + VOA.castMs + ' ms'));
for (const [i, a] of list.entries()) {
  const [id, ang = '0.4', dist = '3', sec = '3', ...fl] = a.split(':');
  const r = await page.evaluate((id, ang, dist, sec, fl, me) => { VOA.paused = true; VOA.mode = 'play'; document.querySelector('#ui').style.display = 'none'; if (fl) { Object.assign(VOA.save.f, JSON.parse(fl)); VOA.world.eras.forEach((e) => e.refresh()); VOA.cast.settle(true); }
    const C = VOA.cast, [l, n] = id.split('.'), who = C.people[id] ?? (n ? C[l][+n] : C[l]), era = who.era ?? { deer: 4, sheep: 2, cat: 2, dog: 1, calf: 1, mammoths: 1, trikes: 0, longs: 0, matriarch: 0, crabs: 5 }[l]; if (VOA.era !== era) { VOA.world.setEra(era); VOA.enterEra(era); }
    const P = VOA.player, at = () => who.pos, y0 = who.yaw + ang; if (me) { P.place(at().x + Math.sin(who.yaw) * me, at().z + Math.cos(who.yaw) * me, who.yaw + Math.PI); } else P.place(at().x + 30, at().z + 30, 0);
    VOA.sim(sec); const p = at(), top = (who.height ?? (who.d ? (who.d.sh + 0.3) * who.s : (who.s ?? 1) * 0.9)); VOA.eye = [p.x + Math.sin(y0) * dist, p.y + top * 0.95 + 0.15, p.z + Math.cos(y0) * dist, p.x, p.y + top * 0.62, p.z, 40]; VOA.draw(); VOA.sim(0.05); VOA.draw(); return [id, +p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1), who.state ?? '']; }, id, +ang, +dist, +sec, fl.join(':'), +(process.env.ME || 0));
  console.log(JSON.stringify(r)); files.push(`${process.env.OUT || "shots/"}${out}_${i}.png`); await page.screenshot({ path: files.at(-1) });
}
console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close(); execFileSync('sh', ['tools/grid.sh', `${process.env.OUT || "shots/"}${out}.png`, process.env.COLS || '4', process.env.TILE || '460', ...files]);
