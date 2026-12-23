// What people do with themselves while nobody is steering, habit by habit, frame by frame.
// node tools/idle.mjs out who "ids|all" [frames] ; who: merryn penhallow trubshaw hazel wren seven jory ila pennalo ; env W H TILE CAM="yaw,pitch,dist[,lookY]" ERA AT="x,z" STAND=1 (somebody who sits, standing) LANTERN=1 (the pennalo has given the lantern away) LOG
// Also measures: feet that slide while they stand, and how far an ankle is from where it was put.
import { open } from './shot.mjs';
import { execFileSync } from 'node:child_process';
const [out, who = 'merryn', ids = 'all', n = '6'] = process.argv.slice(2), dir = process.env.OUT || 'shots/', [cy, cp, cd, ly = 0.95] = (process.env.CAM || '0.5,0.12,3.6').split(',').map(Number), ERA = process.env.ERA ? +process.env.ERA : { merryn: 2, penhallow: 2, trubshaw: 2, hazel: 1, wren: 1, seven: 3, jory: 3, ila: 4, pennalo: 4 }[who], [ax, az] = (process.env.AT || '10,14').split(',').map(Number);
const { browser, page, errors, ready } = await open({ w: +(process.env.W || 300), h: +(process.env.H || 400) }); await ready(); const files = [];
const list = await page.evaluate((who, era, ax, az, upright, lantern, moved) => {
  const G = VOA, P = G.player; G.paused = true; G.mode = 'play'; G.setSetting('foes', 'off'); G.gustOn = () => 0; G.calm = () => 99; document.querySelector('#ui').style.display = 'none'; G.travel.s = era; G.setEra(era); G.s = era; Object.assign(window, { G, P });
  if (who === 'merryn') { P.place(ax, az, 0.4); G.sim(1); const I = P.idle; I.fid.wait = 1e9; I.nap = 1e9; window.S = { him: P.human, bi: P.biped, pos: () => P.pos, yaw: () => P.yaw, list: I.list, play: (h) => { I.fid.since = 50; I.fid.play(h); }, id: () => I.fid.cur?.id }; return I.list.map((h) => h.id); }
  const N = G.cast.people[who]; P.place(N.pos.x + 9, N.pos.z + 9, 0); P.human.root.visible = false; P.idle.fid.wait = 1e9; G.sim(0.6); N.greet = 1e9; if (N.fid) N.fid.wait = 1e9; const rt = { trubshaw: 25.2, jory: 11.6, ila: 0.05, hazel: 0.05, penhallow: 1, wren: 0.2 }[who]; window.again = () => { N.rt = rt ?? N.rt; if (N.to) { N.to = null; N.place(N.pos.x, N.pos.z, N.yaw); } }; again(); N.o.free = () => true; if (lantern) G.setFlag('gotLantern', true); if (moved) N.place(ax, az, 0.4); if (upright) { N.seat = 0; N.human.footW = 1; N.biped.reset(N.pos, N.yaw); }
  const L = N.leisure; if (L) L.wait = 1e9; const all = L ? L.list : [...N.o.habits, N.o.hello]; window.S = { him: N.human ?? N.robot, bi: N.biped, pos: () => N.pos, yaw: () => N.yaw, list: all, play: (h) => (L ?? N.fid).play(h), id: () => (L ?? N.fid).cur?.id, k: N.height }; return all.map((h) => h.id);
}, who, ERA, ax, az, process.env.STAND === '1', process.env.LANTERN === '1', !!process.env.AT);
const want = ids === 'all' ? list : ids.split(','), bad = [];
for (const id of want) {
  const i = list.indexOf(id); if (i < 0) { console.log('no such habit', id, '; there are', list.join(' ')); continue; }
  const dur = await page.evaluate((i) => { window.again?.(); G.sim(0.5); const h = S.list[i]; S.play(h); return h.dur; }, i); let slid = 0, off = 0;
  for (let f = 0; f < +n; f++) {
    const r = await page.evaluate((d, cy, cp, cd, ly) => {
      let t = 0, slid = 0, off = 0; const B = S.bi, A = [], V = G.dev.THREE.Vector3; while (t < d - 1e-4) { const was = B ? B.feet.map((f) => [f.down, f.p.x, f.p.z]) : []; G.step(1 / 60); t += 1 / 60; if (B) B.feet.forEach((f, j) => { if (f.down && was[j][0] && S.him.footW > 0.98) slid = Math.max(slid, Math.hypot(f.p.x - was[j][1], f.p.z - was[j][2])); const b = S.him.rig.bones[S.him.rig.id[j ? 'footR' : 'footL']]; if (f.down && S.him.footW > 0.98 && b) { S.him.root.updateMatrixWorld(); const w = S.him.root.localToWorld(new V().copy(b.position)); const o = B.out[j].p; off = Math.max(off, Math.hypot(w.x - o.x, w.z - o.z)); } }); }
      const p = S.pos(), a = S.yaw() + cy, s = S.k ? S.k / 1.62 : 1, D = cd * (0.4 + 0.6 * s); G.eye = [p.x + Math.sin(a) * D * Math.cos(cp), p.y + ly * s + Math.sin(cp) * D, p.z + Math.cos(a) * D * Math.cos(cp), p.x, p.y + ly * s, p.z, 36]; G.draw(); return [slid, off, S.id() ?? '-'];
    }, dur / (+n + 0.35), cy, cp, cd, ly); slid = Math.max(slid, r[0]); off = Math.max(off, r[1]); if (process.env.LOG) console.log(id, f, r.join(' ')); files.push(`${dir}${out}_${id}_${f}.png`); await page.screenshot({ path: files.at(-1) });
  }
  if (slid > 0.004 || off > 0.03) bad.push(`${id}: slides ${(slid * 100).toFixed(1)} cm, ankle off by ${(off * 100).toFixed(1)} cm`); await page.evaluate(() => G.sim(1.2));
}
console.log(who, want.join(' ')); if (bad.length) console.log(bad.join('\n')); console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean'); await browser.close(); execFileSync('sh', ['tools/grid.sh', `${dir}${out}.png`, n, process.env.TILE || '200', ...files]);
