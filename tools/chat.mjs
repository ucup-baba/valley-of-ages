// Conversations as the player sees them. node tools/chat.mjs out "id[:lines[:flagsJson]]" ... ; W H DPR COLS TILE LANG as env
import { open } from './shot.mjs';
import { execFileSync } from 'node:child_process';
const [out, ...list] = process.argv.slice(2), dir = process.env.OUT || 'shots/', { browser, page, errors, ready } = await open({ w: +(process.env.W || 960), h: +(process.env.H || 600), dpr: +(process.env.DPR || 1) }); await ready(); const files = [];
for (const [i, a] of list.entries()) {
  const [id, n = '1', ...fl] = a.split(':');
  const r = await page.evaluate(async (id, n, fl, lang) => {
    VOA.paused = true; VOA.mode = 'play'; if (VOA.talk.active) { VOA.talk.end(); VOA.sim(0.4); } if (lang) VOA.setSetting('lang', lang); if (fl) { Object.assign(VOA.save.f, JSON.parse(fl)); VOA.world.eras.forEach((e) => e.refresh()); VOA.cast.settle(true); } const who = VOA.cast.people[id]; if (VOA.era !== who.era) { VOA.world.setEra(who.era); VOA.enterEra(who.era); }
    const yaw = who.yaw, P = VOA.player; P.place(who.pos.x + Math.sin(yaw) * 1.9, who.pos.z + Math.cos(yaw) * 1.9, yaw + Math.PI); VOA.cam.snap(); VOA.sim(0.6); VOA.eye = null; P.goTo?.call; VOA.dev.actById('talk.' + id).run(); VOA.sim(0.5); let said = '';
    for (let k = 1; k < +n; k++) { if (VOA.talk.live?.ask) VOA.talk.pick(0); else { VOA.talk.press(); VOA.talk.press(); } VOA.sim(0.35); } VOA.sim(1.3); said = VOA.talk.live?.line?.t?.[0] + ' [' + VOA.talk.live?.line?.feel + ']'; VOA.draw(); VOA.draw(); return id + ': ' + said;
  }, id, n, fl.join(':'), process.env.LANG2 || '').catch((e) => 'ERR ' + e.message);
  console.log(r); await new Promise((r) => setTimeout(r, 260)); files.push(`${dir}${out}_${i}.png`); await page.screenshot({ path: files.at(-1) });
}
console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close(); execFileSync('sh', ['tools/grid.sh', `${dir}${out}.png`, process.env.COLS || '3', process.env.TILE || '640', ...files]);
