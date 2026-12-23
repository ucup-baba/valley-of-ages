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
    } const legs = b.d?.id === 'longneck' ? b.q.feet.map((f) => f.p) : null; let leg = 9; if (legs) for (const f of [0, 1, 2, 3]) { const q = b.q.feet[f].p, a = b.yaw + (f % 2 ? -1 : 1) * 1.4; P.place(q.x + Math.sin(a) * 3, q.z + Math.cos(a) * 3, a + Math.PI); for (let t = 0; t < 1; t += 1 / 30) { const w = b.q.feet[f].p; G.cam.yaw = Math.atan2(w.x - P.pos.x, w.z - P.pos.z) + Math.PI; G.sim(1 / 30, { x: 0, y: 1 }); leg = Math.min(leg, Math.hypot(w.x - P.pos.x, w.z - P.pos.z)); } } out.push({ name, near, tries, leg: legs ? leg : null }); }
    return out; }, e);
  for (const r of rows) { const d = r.leg ?? r.near, ok = r.tries && d > 0.38; if (!ok) bad++; console.log(ok ? '  ok ' : '  BAD', e, r.name.padEnd(12), r.leg == null ? `stopped at ${d.toFixed(2)} m` : `stopped at a leg at ${d.toFixed(2)} m; there is room under the belly`, `${r.tries} sides`); }
}
if (ages.includes(0)) { // a long neck is solid from her nose to the end of her tail, and can be stood on
  const rows = await page.evaluate(() => {
    const G = VOA, P = G.player, out = [], V3 = G.dev.THREE.Vector3; G.setEra(0); G.mode = 'play'; G.sim(0.3);
    for (const [i, b] of G.cast.longs.entries()) {
      const F = b.flesh, at = () => { const p = new V3(); return p.copy(b.pos); }, calm = () => { b.halt(); b.wait = 9; b.face = null; b.pose('stand'); b.v = 0; };
      // straight down on to the back
      P.place(b.pos.x + 12, b.pos.z); G.sim(0.1); calm(); P.pos.copy(at()); P.pos.y = b.pos.y + 9.5 * b.s; P.vel.set(0, 0, 0); P.fallTop = P.pos.y; P.airborne = true; P.set('air'); let t = 0; while (P.state !== 'ground' && t < 5) { calm(); G.sim(1 / 60); t += 1 / 60; } G.sim(0.8); const on = P.col?.tag === 'longneck', y = (P.pos.y - b.pos.y) / b.s; out.push([`${i} dropped on to the back`, on && y > 4.6 && y < 6.2, `stands ${(y * b.s).toFixed(1)} m up, ${P.state}`]);
      // and she walks off with whoever stands there
      const lx = () => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), x = P.pos.x - b.pos.x, z = P.pos.z - b.pos.z; return [x * c - z * s, x * s + z * c]; }, l0 = lx(), w0 = b.pos.clone(); b.go(b.pos.x + Math.sin(b.yaw) * 14, b.pos.z + Math.cos(b.yaw) * 14, false, 2); for (let k = 0; k < 5 * 60; k++) { b.wait = 9; G.sim(1 / 60); } const l1 = lx(); out.push([`${i} carries them along`, P.col?.tag === 'longneck' && Math.hypot(l1[0] - l0[0], l1[1] - l0[1]) < 1.2, `she went ${b.pos.distanceTo(w0).toFixed(1)} m, they slid ${Math.hypot(l1[0] - l0[0], l1[1] - l0[1]).toFixed(2)} m`]);
      // through the air at the neck, the tail and the belly, from the side
      calm(); G.sim(1.5); for (const [name, k] of [['neck', F.cols.length - 8], ['tail', F.cols.length - 1], ['tail root', 5 + 18 + 1 + 3], ['belly', 2], ['head', 5 + 18]]) { const c = F.cols[Math.min(k, F.cols.length - 1)]; let through = 0, near = 9; for (const sd of [1, -1]) { const a = b.yaw + (sd * Math.PI) / 2; calm(); const cx = c.x, cz = c.z, cy = (c.y0 + c.y1) / 2; P.place(cx + Math.sin(a) * 6, cz + Math.cos(a) * 6, a + Math.PI); P.pos.y = cy - 0.8; P.airborne = true; P.set('air'); let side0 = 0; for (let s = 0; s < 1.4; s += 1 / 60) { calm(); P.pos.y = (c.y0 + c.y1) / 2 - 0.8; P.vel.set(-Math.sin(a) * 6.5, 0, -Math.cos(a) * 6.5); P.fly(1 / 60); G.cast.update(1 / 60); G.time += 1 / 60; const dx = P.pos.x - c.x, dz = P.pos.z - c.z, side = dx * Math.sin(a) + dz * Math.cos(a); near = Math.min(near, Math.hypot(dx, dz) - c.r); side0 = side; } if (side0 < -c.r * 0.5 && near < 0.2) through++; } out.push([`${i} flying at the ${name}`, near > 0.14 || through === 0, `closest ${near.toFixed(2)} m from the skin`]); }
    }
    { // her head on the grass: nobody walks through it
      const b = G.cast.longs[2]; b.halt(); b.wait = 99; b.pose('down'); const x = b.pos.x + Math.sin(b.yaw) * 8, z = b.pos.z + Math.cos(b.yaw) * 8, low0 = new V3(x, G.terrain.h(x, z) + 0.5, z); for (let k = 0; k < 240; k++) { b.wait = 99; b.halt(); b.q.reach = low0; b.q.reachW = 1; G.sim(1 / 60); } const h = b.flesh.cols[5 + 18]; let near = 9; for (const sd of [1, -1]) { const a = b.yaw + (sd * Math.PI) / 2; P.place(h.x + Math.sin(a) * 4, h.z + Math.cos(a) * 4, a + Math.PI); for (let s = 0; s < 2.6; s += 1 / 30) { b.wait = 99; b.halt(); b.q.reach = low0; b.q.reachW = 1; G.cam.yaw = Math.atan2(h.x - P.pos.x, h.z - P.pos.z) + Math.PI; G.sim(1 / 30, { x: 0, y: 1 }); near = Math.min(near, Math.hypot(P.pos.x - h.x, P.pos.z - h.z) - h.r); } } const low = h.y0 - b.pos.y; out.push(['2 walking at a grazing head', near > 0.2 && near < 1 && low < 1.6, `closest ${near.toFixed(2)} m from the skin, chin ${low.toFixed(2)} m up`]); }
    return out; });
  for (const [n, ok, s] of rows) { if (!ok) bad++; console.log(ok ? '  ok ' : '  BAD', 'long neck', n.padEnd(28), s); }
}
console.log(errors.slice(0, 5).join('\n') || 'console clean'); console.log(bad ? bad + ' bad' : 'all right'); await browser.close(); process.exit(bad || errors.length ? 1 : 0);
