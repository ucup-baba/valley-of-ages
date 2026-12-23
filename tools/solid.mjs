// Nobody can be walked through: Merryn walks straight at every person and animal, from four sides, and must be stopped at the skin. node tools/solid.mjs [ages]
import { open } from './shot.mjs';
const ages = (process.argv[2] ?? '0,1,2,3,4,5').split(',').map(Number), { browser, page, errors, ready } = await open({ w: 320, h: 200 }); await ready(); let bad = 0;
for (const e of ages) {
  const rows = await page.evaluate((e) => {
    const G = VOA, P = G.player, out = [], C = () => G.cast; G.paused = true; G.setSetting('foes', 'off'); G.gustOn = () => 0; G.setEra(e); G.mode = 'play'; G.sim(0.3);
    const HERE = [['trikes', 'longs'], ['mammoths', 'calf', 'dog'], ['sheep', 'cat', 'horse'], ['elephant'], ['deer', 'stag'], ['crabs']][e], all = Object.values(C().people).filter((n) => n.era === e).map((n) => [n.id, n]); for (const k of HERE) [C()[k]].flat().forEach((b, i) => all.push([k + (Array.isArray(C()[k]) ? i : ''), b]));
    for (const [name, b] of all) { let near = 9, tries = 0; for (let s = 0; s < 4; s++) {
      const a = b.yaw + (s * Math.PI) / 2 + 0.2; P.place(b.pos.x + Math.sin(a) * 4.5, b.pos.z + Math.cos(a) * 4.5, a + Math.PI); if (Math.abs(P.pos.y - b.pos.y) > 1.6) continue; tries++;
      for (let t = 0; t < 1.6; t += 1 / 30) { G.cam.yaw = Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z) + Math.PI; G.sim(1 / 30, { x: 0, y: 1 }); if (Math.abs(P.pos.y - b.pos.y) < 0.9) near = Math.min(near, Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z)); }
    } const legs = (b.cols ?? []).length > 2 ? b.q.feet.map((f) => f.p) : null; let leg = 9; if (legs) for (const f of [0, 1, 2, 3]) { const q = b.q.feet[f].p, a = b.yaw + (f % 2 ? -1 : 1) * 1.4; P.place(q.x + Math.sin(a) * 3, q.z + Math.cos(a) * 3, a + Math.PI); for (let t = 0; t < 1; t += 1 / 30) { const w = b.q.feet[f].p; G.cam.yaw = Math.atan2(w.x - P.pos.x, w.z - P.pos.z) + Math.PI; G.sim(1 / 30, { x: 0, y: 1 }); leg = Math.min(leg, Math.hypot(w.x - P.pos.x, w.z - P.pos.z)); } } out.push({ name, near, tries, leg: legs ? leg : null }); }
    return out; }, e);
  for (const r of rows) { const d = r.leg ?? r.near, ok = r.tries && d > 0.38; if (!ok) bad++; console.log(ok ? '  ok ' : '  BAD', e, r.name.padEnd(12), r.leg == null ? `stopped at ${d.toFixed(2)} m` : `stopped at a leg at ${d.toFixed(2)} m; there is room under the belly`, `${r.tries} sides`); }
}
console.log(errors.slice(0, 5).join('\n') || 'console clean'); console.log(bad ? bad + ' bad' : 'all right'); await browser.close(); process.exit(bad || errors.length ? 1 : 0);
