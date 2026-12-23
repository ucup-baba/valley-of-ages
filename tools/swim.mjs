// Does everybody in the water behave? node tools/swim.mjs [ages] [seconds]   Counts who is stranded, under the bottom, out of the water, stuck or lost.
import { open } from './shot.mjs';
const [ages = '0,1,2,3,4,5', secs = '90'] = process.argv.slice(2); const { browser, page, errors, ready } = await open({ w: 320, h: 180 }); await ready(); let bad = 0;
await page.evaluate(() => { document.querySelector('#ui').style.display = 'none'; VOA.paused = true; VOA.mode = 'play'; });
for (const e of ages.split(',').map(Number)) {
  const t = Date.now(); const rows = await page.evaluate((e, secs) => {
    const G = VOA, S = G.sea; G.setEra(e); G.mode = 'play'; G.player.place(-14, 28, 0); G.sim(0.5, null, 1 / 30); const w = e === 1 ? 0 : G.dev.U.uWater.value, out = {}; let ms = 0, n = 0;
    for (const s of S.schools[e]) out[s.R.id] = { n: s.list.length, dry: 0, under: 0, above: 0, nan: 0, lost: 0, still: 0, leaps: 0, air: 0, v: 0, turn: 0, k: 0, far: 0, swept: 0 };
    const was = new Map(); for (let t = 0; t < secs; t += 1 / 30) {
      const a = performance.now(); G.step(1 / 30); ms += performance.now() - a; n++; if (n % 15) continue;
      for (const s of S.schools[e]) { const o = out[s.R.id]; for (const f of s.list) { const g = G.terrain.h(f.x, f.z), p = was.get(f), L = s.L * f.s; o.k++; if (![f.x, f.y, f.z, f.yaw, f.pitch, f.roll, f.bend, f.ph].every(Number.isFinite)) o.nan++; if (s.R.mind !== 'crawl' && s.R.mind !== 'hole') { if (w - g < 0.5) o.dry++; if (f.y < g + 0.02) o.under++; if (!f.up && f.y > w + 0.05) o.above++; if (Math.hypot(f.x, f.z) > 122 + L * 0.5) o.lost++; } if (f.up) o.air++; o.v += f.v; if (p) { const d = Math.hypot(f.x - p[0], f.z - p[1]); if (d < 0.03) o.still++; if (d > 0.5 * 9) o.swept++; o.turn = Math.max(o.turn, Math.abs(Math.atan2(Math.sin(f.yaw - p[2]), Math.cos(f.yaw - p[2]))) * 2); } was.set(f, [f.x, f.z, f.yaw]); } }
    } return { out, ms: ms / n };
  }, e, +secs);
  console.log(`--- ${e}   step ${rows.ms.toFixed(2)} ms   (${((Date.now() - t) / 1000).toFixed(0)} s)`); for (const [k, o] of Object.entries(rows.out)) { const p = (x) => ((100 * x) / o.k).toFixed(1).padStart(5) + '%'; const wrong = o.nan || o.under / o.k > 0.002 || o.dry / o.k > 0.004 || o.above / o.k > 0.004 || o.lost || o.swept; if (wrong) bad++; console.log(`${wrong ? '!!' : 'ok'} ${k.padEnd(11)} ${String(o.n).padStart(3)}  dry ${p(o.dry)}  under ${p(o.under)}  above ${p(o.above)}  still ${p(o.still)}  air ${p(o.air)}  v ${(o.v / o.k).toFixed(2)}  turn ${o.turn.toFixed(1)}/s${o.nan ? '  NaN ' + o.nan : ''}${o.lost ? '  lost ' + o.lost : ''}${o.swept ? '  jumps ' + o.swept : ''}`); }
}
console.log(errors.length ? errors.slice(0, 8).join('\n') : 'console clean', bad ? `${bad} wrong` : 'all well'); await browser.close(); process.exit(bad ? 1 : 0);
