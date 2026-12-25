// GPU timings per configuration. node tools/perf.mjs [w h] ; each case is a snippet that switches something off.
//   PART=clock node tools/perf.mjs [w h]   the clock over the lake instead: from outside, on its floors, with the bird, and in the kitchen. QUALITY=low for a small phone
import { open } from './shot.mjs';
const [w = 1280, h = 720] = process.argv.slice(2).map(Number);
const { browser, page, errors, ready } = await open({ w, h, args: ['--disable-frame-rate-limit', '--disable-gpu-vsync', '--enable-webgl-developer-extensions'] });
await ready();
await page.evaluate(() => {
  const gl = VOA.r.gl.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); window.__ext = !!ext;
  const real = VOA.r.frame.bind(VOA.r); let q = null, pend = [];
  window.__t = [];
  VOA.r.frame = (f) => {
    if (ext) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); }
    const a = performance.now(); real(f); window.__cpu = (window.__cpu || 0) * 0.9 + (performance.now() - a) * 0.1;
    if (ext) { gl.endQuery(ext.TIME_ELAPSED_EXT); pend.push(q); while (pend.length && gl.getQueryParameter(pend[0], gl.QUERY_RESULT_AVAILABLE)) window.__t.push(gl.getQueryParameter(pend.shift(), gl.QUERY_RESULT) / 1e6); }
  };
});
const run = async (name, js) => {
  if (js) await page.evaluate(js);
  await new Promise((r) => setTimeout(r, process.env.PART ? 1200 : 350));
  const r = await page.evaluate(async (long) => { window.__t = []; const n0 = performance.now(); let f = 0, last = n0, worst = 0; await new Promise((ok) => { const k = () => { const n = performance.now(); worst = Math.max(worst, n - last); last = n; f++; n - n0 > long ? ok() : requestAnimationFrame(k); }; k(); }); const t = window.__t.slice().sort((a, b) => a - b); return { ext: window.__ext, gpu: t[t.length >> 1], cpu: window.__cpu, fps: (f * 1000) / long, worst, calls: VOA.r.gl.info.render.calls, tris: VOA.r.gl.info.render.triangles }; }, process.env.PART ? 2500 : 600);
  console.log(name.padEnd(26), 'gpu', r.gpu?.toFixed(2), 'ms  cpu', r.cpu.toFixed(2), 'fps', r.fps.toFixed(0), 'longest frame', r.worst.toFixed(0), 'ms  calls', r.calls, 'tris', r.tris);
};
if (process.env.QUALITY) await page.evaluate((q) => VOA.setSetting('quality', q), process.env.QUALITY);
const floor = (f) => `up(${f})`, clock = [
  ['the lake, no clock', `{ const V = VOA; V.mode = 'play'; V.brolly.meet = () => 'miss'; V.player.place(2, 18, 0); V.cam.yaw = Math.atan2(2 + 36, 18 - 60); V.cam.pitch = -0.1; V.sim(0.5); window.up = (f) => { const k = V.climb, was = k.where === 'on'; V.brolly.cups = 5; if (!was) { V.save.said.push('tower.in', 't.towerIn', 't.towerKey', 't.towerTen'); k.keep({ seen: true, seed: 7, at: f, best: f - 1 }); V.sim(0.3); const p = k.mooring; V.player.place(p.x, p.z, 0); V.cam.snap(); V.sim(0.3); k.ascend(); V.scene.skip(); V.sim(0.4); } k.haul(f); V.scene.skip(); V.sim(1.5); }; }`],
  ['the lake, with the clock', `{ const V = VOA; V.save.visited.splice(0, 9, 0, 1, 2, 3, 4, 5); V.setFlag('wax2', true); V.setFlag('ended', true); V.climb.make(true); V.climb.keep({ seen: true, seed: 7, at: 1, best: 0 }); V.climb.settle(); V.player.place(2, 18, 0); V.cam.yaw = Math.atan2(2 + 36, 18 - 60); V.cam.pitch = -0.1; V.sim(0.5); }`],
  ['underneath it', `{ const V = VOA, p = V.climb.mooring; V.player.place(p.x, p.z, 0); V.cam.pitch = -0.5; V.sim(0.5); }`],
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((f) => ['floor ' + f, floor(f)]), ['the bird', floor(11)], ['the bird, in a temper', `{ const g = VOA.giants.guest; VOA.dev.inp.tap('attack'); VOA.sim(0.4); g.phase = 2; g.hp = g.max * 0.3; g.ready(); g.set('stalk'); g.cool = 0; }`],
  ['the kitchen', `{ const V = VOA, E = V.ending; V.giants.clear(); V.climb.reset(); V.setEra(2); V.climb.keep({ seen: true, seed: 7, at: 12, best: 11, won: 1 }); V.climb.settle(); V.player.place(-38, -12, 0); V.cam.snap(); V.sim(0.3); E.start('home'); E.i = 4; E.next(); }`],
  ['forty floors up', `{ const V = VOA; V.ending.finish(); V.sim(1); V.setFlag('homed', true); V.climb.reset(); V.climb.keep({ seen: true, seed: 7, at: 34, best: 40, won: 3 }); V.climb.settle(); up(40); }`],
];
const cases = process.env.CASES ? JSON.parse(process.env.CASES) : process.env.PART === 'clock' ? clock : [
  ['all', ''],
  ['no msaa', 'VOA.r.q.msaa=0; VOA.fit()'],
  ['+ no grass', 'VOA.grass.group.visible=false'],
  ['+ no ao', 'VOA.r.q.ao=false'],
];
for (const [n, js] of cases) await run(n, js);
console.log(errors.slice(0, 5).join('\n') || 'console clean');
await browser.close();
