// Nobody touches the controls: what happens, and does it stop the moment somebody does?
// node tools/still.mjs [wait|stop|people] [era] ; wait: four minutes of standing about, what was done and whether anything ever jumps ; stop: every habit interrupted by walking, a swing, a guard, a jump and a word ; people: what the others get up to, 150 seconds each, in every age or in [era]
import { open } from './shot.mjs';
const [what = 'wait', era = '2'] = process.argv.slice(2), { browser, page, errors, ready } = await open({ w: 480, h: 300 }); await ready(); let bad = 0; const say = (ok, ...a) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', ...a); };
await page.evaluate((era) => {
  const G = VOA, P = G.player; G.paused = true; G.mode = 'play'; G.setSetting('foes', 'off'); G.travel.s = era; G.setEra(era); G.s = era; Object.assign(window, { G, P, I: P.idle, inp: G.dev.inp, V: G.dev.THREE.Vector3 }); G.r.draw = () => {};
  window.key = (t, code) => dispatchEvent(new KeyboardEvent(t, { code, bubbles: true })); window.run = (n) => { for (let i = 0; i < n; i++) G.step(1 / 60); };
  /** Hands, head, feet and umbrella, in the world. */ window.points = () => { const h = P.human, w = (o) => h.root.localToWorld(new V().copy(o.position)); h.root.updateMatrixWorld(); return { handL: w(h.handL), handR: w(h.handR), head: w(h.headTop), umbrella: P.umb.group.position.clone(), tip: P.umb.group.localToWorld(new V(0, 1, 0)) }; };
}, +era);
if (what === 'wait') {
  const r = await page.evaluate(() => {
    P.place(10, 14, 0.4); run(30); const log = {}, order = [], jumps = []; let was = points(), last = null, gap = 0, longest = 0, turns = 0, t0 = I.turn, looked = 0, ground = 9, slid = 0;
    for (let i = 0; i < 60 * 240; i++) {
      const f = P.biped.feet.map((f) => [f.down, f.p.x, f.p.z]); G.step(1 / 60); const q = points(), id = I.fid.cur?.id ?? null; P.umb.group.updateMatrixWorld(); q.tip = P.umb.group.localToWorld(new V(0, 1, 0)); for (const k in q) { const d = q[k].distanceTo(was[k]); if (i > 2 && id !== 'golf' && d > (k === 'tip' ? 0.66 : k === 'umbrella' ? 0.3 : 0.16)) jumps.push(`${k} ${d.toFixed(2)} m at ${(i / 60).toFixed(1)} s in ${id} ${I.fid.t.toFixed(2)}`); } was = q;
      P.biped.feet.forEach((g, j) => { if (g.down && f[j][0] && P.human.footW > 0.98) slid = Math.max(slid, Math.hypot(g.p.x - f[j][1], g.p.z - f[j][2])); }); if (id !== last) { if (id) { log[id] = (log[id] ?? 0) + 1; order.push(id); } last = id; } if (id) gap = 0; else longest = Math.max(longest, gap += 1 / 60); if (Math.abs(I.turn - t0) > 0.4) { turns++; t0 = I.turn; } if (P.human.look) looked++; ground = Math.min(ground, P.pos.y - G.terrain.h(P.pos.x, P.pos.z));
    }
    return { log, order: order.length, kinds: Object.keys(log).length, longest, turns, looked: looked / 14400, jumps: jumps.length, some: jumps.slice(0, 12), slid, back: order.some((a, i) => a === order[i + 1]) };
  });
  console.log(JSON.stringify(r.log)); say(r.kinds >= (era === '1' ? 9 : 12), r.order, 'habits,', r.kinds, 'different ones in four minutes'); say(r.longest < 9, 'longest pause without one', r.longest.toFixed(1), 's'); say(!r.back, 'never the same one twice running'); say(r.turns > 2, 'turned round by itself', r.turns, 'times; looks at something', Math.round(r.looked * 100) + ' % of the time'); say(!r.jumps, r.jumps, 'jumps', r.some.join(' | ')); say(r.slid < 0.004, 'feet slide', (r.slid * 100).toFixed(2), 'cm');
}
if (what === 'stop') {
  const rows = await page.evaluate(() => {
    G.gustOn = () => 0; G.calm = () => 99; // the wind has its own way of interrupting
    const ways = { walk: () => { inp.script = { x: 0, y: 1 }; }, swing: () => { key('keydown', 'KeyQ'); }, guard: () => { key('keydown', 'KeyX'); }, jump: () => { key('keydown', 'Space'); } }, done = { walk: () => P.speed > 0.6, swing: () => P.state === 'swing', guard: () => G.brolly.guarding, jump: () => P.airborne || P.vel.y > 1 }, out = [];
    for (const h of I.list) for (const w in ways) {
      inp.script = null; for (const c of ['KeyQ', 'KeyX', 'Space']) key('keyup', c); G.brolly.reset(); P.place(10, 14, 0.4); run(40); I.fid.cur = null; I.fid.since = 60; I.turn = 0.8; I.aim = 0.8; I.fid.play(h); run(Math.round(h.dur * 0.45 * 60)); const y0 = P.yaw + I.turn, held = I.S.um.held, on = I.fid.cur?.id === h.id; let was = points(), far = 0; ways[w](); let n = 0; while (!done[w]() && n < 60) { run(1); n++; const q = points(); far = Math.max(far, q.handR.distanceTo(was.handR), q.head.distanceTo(was.head)); was = q; }
      const y1 = P.human.yaw; run(14); const left = I.fid.cur?.id ?? null; run(16); out.push({ h: h.id, w, n, on, held, left, um: P.umbMode ?? null, far, dy: Math.abs(Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0))), tick: I.tick?.visible ?? false, spin: I.S.spin });
    } inp.script = null; return out;
  });
  const by = {}; for (const r of rows) { const b = (by[r.w] ??= { n: 0, max: 0, far: 0 }); b.n++; b.max = Math.max(b.max, r.n); b.far = Math.max(b.far, r.far); const late = r.n > (r.w === 'walk' ? 24 : r.w === 'guard' ? 14 : 8); if (!r.on || late || r.left || r.tick || r.spin) say(false, r.h, 'interrupted by', r.w, ': answers after', r.n, 'frames', r.on ? '' : '(the habit was not running)', r.left ? 'and goes on with ' + r.left : '', r.tick ? 'watch still in the hand' : ''); }
  for (const w in by) say(true, w.padEnd(6), by[w].n, 'interruptions, slowest answer', Math.round((by[w].max * 1000) / 60), 'ms, largest movement of a hand or the head in one frame', by[w].far.toFixed(2), 'm');
}
if (what === 'people') for (const e of process.argv[3] ? [+era] : [1, 2, 3, 4]) {
  const r = await page.evaluate((e) => {
    G.travel.s = e; G.setEra(e); G.s = e; const all = Object.values(G.cast.people).filter((n) => n.era === e), out = [];
    for (const n of all) { P.place(n.pos.x + 9, n.pos.z + 9, 0); P.idle.fid.wait = 1e9; const log = {}; let last = null, jumps = 0, where = '', slid = 0, w0 = null; n.greet = 1e9; for (let i = 0; i < 60 * 150; i++) { const f = n.biped?.feet.map((f) => [f.down, f.p.x, f.p.z]); G.step(1 / 60); if (i % 60 === 0) { const d = Math.hypot(n.pos.x - P.pos.x, n.pos.z - P.pos.z); if (d > 40) P.place(n.pos.x + 9, n.pos.z + 9, 0); } const id = (n.leisure ?? n.fid).cur?.id ?? null; if (id !== last) { if (id) log[id] = (log[id] ?? 0) + 1; last = id; }
        if (n.human) { const h = n.human, q = [h.handL, h.handR, h.headTop].map((o) => o.position.clone()); if (w0) q.forEach((a, j) => { const d = a.distanceTo(w0[j]); if (d > 0.13) { jumps++; where ||= `${['handL', 'handR', 'head'][j]} ${d.toFixed(2)} in ${id} ${n.fid.t.toFixed(2)} rt ${n.rt.toFixed(1)}`; } }); w0 = q; n.biped.feet.forEach((g, j) => { if (g.down && f[j][0] && h.footW > 0.98 && !n.to) slid = Math.max(slid, Math.hypot(g.p.x - f[j][1], g.p.z - f[j][2])); }); } } out.push({ id: n.id, log, jumps, where, slid }); }
    return out;
  }, e);
  for (const n of r) { const k = Object.values(n.log).reduce((a, b) => a + b, 0); say(k >= (n.id === 'trubshaw' || n.id === 'pennalo' ? 5 : 8) && Object.keys(n.log).length >= 3 && !n.jumps && n.slid < 0.004, n.id.padEnd(9), k, 'habits in 150 s', JSON.stringify(n.log), n.jumps ? `JUMPS ${n.jumps}: ${n.where}` : '', n.slid > 0.004 ? 'feet slide ' + (n.slid * 100).toFixed(1) + ' cm' : ''); }
}
console.log(errors.slice(0, 6).join('\n') || 'console clean'); console.log(bad ? bad + ' to look at' : 'all fine'); await browser.close();
