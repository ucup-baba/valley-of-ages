// The clock over the lake, looked at while it happens: node tools/climb.mjs out-prefix part [seconds between pictures] [how many] [w h]
// parts: reveal | up (the first time) | again | key | down | at<N> (up to floor N) | land (from the back of a pterosaur)
import { open } from './shot.mjs';
import { mkdirSync } from 'node:fs'; import { dirname } from 'node:path';
const [out, part = 'reveal', gap = '1', count = '12', w = '960', h = '540'] = process.argv.slice(2); mkdirSync(dirname(out + 'x'), { recursive: true });
const { browser, page, errors, ready } = await open({ w: +w, h: +h }); await ready();
const run = (f, ...a) => page.evaluate(f, ...a);
console.log(await run((part) => {
  const V = window.VOA, k = V.climb; V.hold = true; V.paused = true; V.setFlag('ended', true); k.make(true); if (+new URLSearchParams(location.search).get('era')) V.setEra(2);
  if (part === 'reveal') { V.player.place(5, 9, 0); V.sim(5.2); return `${k.where} scene ${V.scene.on}`; }
  k.keep({ seen: true, seed: 7, at: part.startsWith('at') ? +part.slice(2) : 1 }); V.sim(0.2); const p = k.mooring; V.player.place(p.x, p.z, 0); V.cam.snap(); V.sim(0.6); if (part === 'again') V.save.said.push('tower.in');
  if (part === 'there') return `${k.where}`;
  if (part === 'land') { V.setEra(0); V.sim(0.3); const F = V.flight, f = F.list.find((q) => q.d.id === 'ptero'); V.player.place(f.pos.x + 2, f.pos.z, 0); V.sim(0.3); F.mount(f); V.sim(2.5); F.launch(f); V.sim(2); f.pos.set(6, 52, 84); f.yaw = -2.1; V.sim(0.6, { x: 0, y: 1 }); const doable = V.dev.doable?.().map((a) => a.id) ?? []; k.alight(); return `${k.where} ${V.player.state} ${doable}`; } k.ascend(); if (part === 'up' || part === 'again') return `${k.where} ${V.player.state}`; V.scene.skip(); V.sim(1.2); if (part === 'key' || part.startsWith('at')) { const a = k.tower.out(-4.4, 0, 11.7), b = k.tower.out(-3.2, 0, 9.6); V.player.stand(b.x, b.z, k.tower.y); V.cam.snap(); V.sim(0.3); k.wind(); return `${k.where} ${k.phase}`; }
  k.descend(); return `${k.where}`;
}, part));
for (let i = 0; i < +count; i++) {
  const r = await run((gap) => { const V = window.VOA; V.sim(gap); V.draw(); const p = V.player.pos, k = V.climb; return `${k.where}/${k.phase} floor ${k.floor} era ${V.era} s ${V.s.toFixed(2)} ${V.player.state} ${[p.x, p.y, p.z].map((n) => n.toFixed(1))} disc ${k.tower.y.toFixed(1)} here ${k.tower.here.toFixed(2)} scene ${V.scene.on}`; }, +gap);
  await page.screenshot({ path: `${out}${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 82 }); console.log(i, r);
}
console.log(errors.length ? errors.slice(0, 12).join('\n') : 'console clean'); await browser.close();
