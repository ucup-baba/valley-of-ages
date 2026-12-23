// GPU timings per configuration. node tools/perf.mjs [w h] ; each case is a snippet that switches something off.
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
  await new Promise((r) => setTimeout(r, 350));
  const r = await page.evaluate(async () => { window.__t = []; const n0 = performance.now(); let f = 0; await new Promise((ok) => { const k = () => { f++; performance.now() - n0 > 600 ? ok() : requestAnimationFrame(k); }; k(); }); const t = window.__t.slice().sort((a, b) => a - b); return { ext: window.__ext, gpu: t[t.length >> 1], cpu: window.__cpu, fps: f / 0.6, calls: VOA.r.gl.info.render.calls, tris: VOA.r.gl.info.render.triangles }; });
  console.log(name.padEnd(26), 'gpu', r.gpu?.toFixed(2), 'ms  cpu', r.cpu.toFixed(2), 'fps', r.fps.toFixed(0), 'calls', r.calls, 'tris', r.tris);
};
const cases = process.env.CASES ? JSON.parse(process.env.CASES) : [
  ['all', ''],
  ['no msaa', 'VOA.r.q.msaa=0; VOA.fit()'],
  ['+ no grass', 'VOA.grass.group.visible=false'],
  ['+ no ao', 'VOA.r.q.ao=false'],
];
for (const [n, js] of cases) await run(n, js);
console.log(errors.slice(0, 5).join('\n') || 'console clean');
await browser.close();
