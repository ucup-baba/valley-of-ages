// Somebody else's elbow. Runs inside the page: FIGHT(skill) looks at the scuffle and says what the stick and the buttons should do for the next step.
// skill 0 flails and never defends, 1 defends now and then, 2 is annoyingly good.
(() => {
  const G = window.VOA; let guardFor = 0, pressT = 0, rollT = 0, seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), made = new WeakMap();
  window.FIGHT = (skill = 1, dt = 1 / 30) => {
    const P = G.player, B = G.brolly, c = G.cam.yaw, o = { x: 0, y: 0 }; if (B.out || P.frozen) return o; let f = null, s = 1e9; for (const q of G.foes.here) { if (!q.solid || (!q.keen && q.st !== 'notice' && q.dist() > 8)) continue; const d = q.dist() - q.r + (q.st === 'air' ? -0.5 : 0); if (d < s) { s = d; f = q; } } if (!f) return null;
    const steer = (ax, az, m = 1) => { const l = Math.hypot(ax, az) || 1; o.x = ((ax / l) * Math.cos(c) - (az / l) * Math.sin(c)) * m; o.y = (-(ax / l) * Math.sin(c) - (az / l) * Math.cos(c)) * m; }; pressT -= dt; rollT -= dt; guardFor -= dt;
    for (const q of G.foes.here) { if (q.st !== 'wind' && q.st !== 'strike') continue; const left = q.st === 'wind' ? q.dur - q.t : 0, near = q.dist() < (q.blow?.far ?? 3) + 1.2; if (!near || left > 0.14 || (q.st === 'strike' && q.q > 0.5)) continue; let w = made.get(q); if (!w || w.b !== q.blow || w.at < q.clock - 1.5) { w = { b: q.blow, at: q.clock, r: rnd() }; made.set(q, w); } if (w.used) continue; if (w.r < [0, 0.4, 0.95][skill]) { w.used = true; if (skill === 2 && P.state !== 'air') { guardFor = 0.45; f = q; } else if (w.r < 0.2) guardFor = 0.6; else rollT = 0.001; } }
    const dx = f.pos.x - P.pos.x, dz = f.pos.z - P.pos.z; if (guardFor > 0) { o.guard = true; if (rollT > 0) o.jump = true; if (B.riposte > 0 && pressT <= 0) { o.attack = true; pressT = 0.2; } return o; }
    if (rollT > 0) { o.guard = true; o.tapJump = true; steer(-dz, dx); rollT = 0; return o; } const reach = 1.75; if (s > reach - 0.4) steer(dx, dz, 1); o.sprint = s > 5; if (s < reach + (P.sprinting ? 2.2 : 0) && pressT <= 0) { o.attack = true; pressT = 0.17 + rnd() * 0.08; } if (skill > 0 && B.move && B.move.id !== 'rise' && f.st === 'hurt' && rnd() < 0.03) o.tapJump = true; return o;
  };
  /** Plays for a while. */
  window.DUEL = (sec, skill = 1, dt = 1 / 60) => { const inp = G.dev.inp; for (let t = 0; t < sec; t += dt) { const o = window.FIGHT(skill, dt) ?? { x: 0, y: 0 }; if (o.tapJump) inp.tap('jump'); inp.script = { x: o.x, y: o.y, sprint: o.sprint, guard: o.guard, attack: o.attack }; G.step(dt); } inp.script = null; };
})();
