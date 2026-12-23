// A player made of arithmetic. Runs inside the page (see play.mjs) and uses only the stick, the buttons, the panel and the
// dialogue choices: it walks, swims, glides, rides and climbs to wherever the game's own goals point, and keeps a diary.
(() => {
  const V = window.VOA, D = V.dev, inp = D.inp, DT = 1 / 30, V3 = D.THREE.Vector3, C = 0.6, O = -115.8, N = 387;
  const B = (window.B = { log: [], n: 0, wedged: [], lost: [], opts: {}, frames: 0, trips: [], busy: false });
  const P = () => V.player, h = (x, z) => V.terrain.h(x, z), hyp = Math.hypot, water = () => D.U.uWater.value, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const at = () => { const p = P().pos; return `(${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}) ${P().state} age ${V.era}`; };
  const say = (...a) => { const t = Math.round(B.n * DT); B.log.push(`${String(Math.floor(t / 60)).padStart(3)}:${String(t % 60).padStart(2, '0')}  ${a.join(' ')}`); }; B.say = say;
  /** One thirtieth of a second. Now and then the page is allowed a real frame, so that drawing and cards are part of the test. */
  B.step = async (x = 0, y = 0, o = {}) => {
    if (B.opts.fight != null && !B.brawling && V.foes.busy > 0 && V.mode === 'play' && !V.talk.active && !V.scene.on && !P().frozen && P().state === 'ground') await B.brawl();
    V.paused = true; inp.script = { x, y, sprint: !!o.sprint, jump: !!o.jump, guard: !!o.guard, attack: !!o.attack }; V.step(DT); B.n++; if (B.n % 240 === 0) { V.paused = false; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); V.paused = true; B.frames++; }
    if (B.halt) { B.halt = false; inp.script = null; throw new Error('HALT'); }
  };
  /** Somebody has taken offence: that is seen to before anything else. `opts.fight` is how good the elbow is, 0 to 2. */
  B.fights = []; B.brawl = async () => {
    B.brawling = true; const n0 = B.n, b = V.brolly, c0 = b.cups, r0 = V.save.stats.rests ?? 0, e = V.era, who = V.foes.here.find((f) => f.keen)?.k.id ?? '?'; let lull = 0;
    try { while ((V.foes.busy > 0 || b.out || lull++ < 8) && (B.n - n0) * DT < 120 && V.mode === 'play' && !V.talk.active) { if (V.foes.busy > 0) lull = 0; const f = (b.out ? null : window.FIGHT(B.opts.fight, DT)) ?? { x: 0, y: 0 }; if (f.tapJump) inp.tap('jump'); await B.step(f.x, f.y, f); } } finally { B.brawling = false; }
    const s = (B.n - n0) * DT, lost = (V.save.stats.rests ?? 0) > r0; B.fights.push([e, who, +s.toFixed(1), c0, b.cups, lost ? 'lost' : 'won']); B.shaken = true; if (s > 118) { const q = P().pos; B.log.push(`!! a fight without end: ${who} in age ${e} at (${q.x.toFixed(1)}, ${q.z.toFixed(1)}) ${V.foes.here.filter((f) => f.keen).map((f) => `${f.k.id}:${f.st} ${f.dist().toFixed(1)} m hp ${f.hp}`).join(', ')}`); }
  };
  B.wait = async (s) => { for (let i = 0; i < s / DT; i++) await B.step(); };
  B.until = async (f, s = 10, x = 0, y = 0, o = {}) => { for (let i = 0; i < s / DT; i++) { if (f()) return true; await B.step(x, y, o); } return !!f(); };
  const tap = (b) => inp.tap(b);

  // ---------------------------------------------------------------------------------------- finding the way
  let key = '', Y, K; const avoid = [];
  /** 1 to walk, 2 to swim, 0 not at all. */
  const survey = () => {
    const f = V.save.f, k = [V.era, V.iceY, f.planted, f.melted, f.buried, f.beacon, (f.hearths ?? []).length].join(); if (k === key) return; key = k; Y = new Float32Array(N * N); K = new Uint8Array(N * N); const ice = V.iceY != null, w = water(), nor = new V3();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = O + i * C, z = O + j * C; if (hyp(x, z) > 114) continue; const g0 = h(x, z), g = D.groundAt(x, z, g0 + 0.5), n = j * N + i; let y = g.y; if (!ice && w - y > 1.2) { Y[n] = w - 1.38; const q = { x, z }; D.pushOut(q, 0.36, w - 1.3, w + 0.4); K[n] = hyp(q.x - x, q.z - z) < 0.04 ? 2 : 0; continue; }
      const q = { x, z }; D.pushOut(q, 0.36, y, y + 1.7); V.terrain.normal(x, z, nor); Y[n] = y; K[n] = hyp(q.x - x, q.z - z) < 0.04 && (g.col || nor.y > 0.72 || y < w + 0.95 || ice && y > g0 + 0.01) ? 1 : 0;
    }
  };
  const cell = (x, z) => Math.max(0, Math.min(N - 1, Math.round((z - O) / C))) * N + Math.max(0, Math.min(N - 1, Math.round((x - O) / C))), px = (n) => O + (n % N) * C, pz = (n) => O + Math.floor(n / N) * C;
  const free = (n) => { if (!K[n]) return 0; const x = px(n), z = pz(n); for (const a of avoid) if (a.t > B.n && hyp(a.x - x, a.z - z) < a.r) return 0; for (const c of V.dynCols ?? []) if (c.t === 'c' && c.y1 > Y[n] + 0.4 && c.y0 < Y[n] + 1.6 && hyp(c.x - x, c.z - z) < c.r + 0.35) return 0; return K[n]; };
  const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.415], [1, -1, 1.415], [-1, 1, 1.415], [-1, -1, 1.415]];
  B.route = (x, z, near) => {
    survey(); const p = P().pos; let s = cell(p.x, p.z); if (!free(s)) { let b = 1e9, m = s; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const n = s + j * N + i, d = hyp(i, j); if (d < b && n >= 0 && n < N * N && free(n) && Math.abs(Y[n] - p.y) < 1.5) { b = d; m = n; } } s = m; }
    const G = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), heap = [[0, s]], push = (e) => { let i = heap.push(e) - 1; while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    G[s] = 0; let best = s, bd = 1e9; const H = (n) => hyp(px(n) - x, pz(n) - z); while (heap.length) {
      const [f, n] = pop(), d = H(n); if (f > G[n] + d + 1e-3) continue; if (d < bd) { bd = d; best = n; } if (d <= near) break;
      const i0 = n % N, j0 = (n / N) | 0; for (const [di, dj, l] of NB) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const m = j * N + i, k = free(m); if (!k) continue; if (di && dj && (!K[j0 * N + i] || !K[j * N + i0])) continue; const up = Y[m] - Y[n]; if (up > (K[n] === 2 ? 1.6 : 0.95) || up < -3.2) continue; const c = G[n] + C * l * (k === 2 ? 1.9 : 1) + (up > 0.44 ? 2.5 : 0) + Math.max(0, up) * 1.2; if (c < G[m] - 1e-4) { G[m] = c; from[m] = n; push([c + H(m), m]); } }
    }
    const path = []; for (let n = best; n !== -1; n = from[n]) path.push([px(n), pz(n), Y[n]]); path.reverse(); return { path, short: bd > near + 0.4 ? bd : 0 };
  };
  const clear = (a, b) => { const d = hyp(b[0] - a[0], b[1] - a[1]), m = Math.ceil(d / 0.3); let y = null; for (let i = 0; i <= m; i++) { const n = cell(a[0] + ((b[0] - a[0]) * i) / m, a[1] + ((b[1] - a[1]) * i) / m); if (!free(n)) return false; if (y != null && Math.abs(Y[n] - y) > 0.6) return false; y = Y[n]; } return true; };
  /** Pushes the stick towards a place, whichever way the camera happens to look. */
  const steer = async (x, z, o = {}) => { const p = P().pos, d = hyp(x - p.x, z - p.z) || 1, dx = (x - p.x) / d, dz = (z - p.z) / d, a = V.cam.yaw, m = o.m ?? 1; if (!o.still) { let e = Math.atan2(-dx, -dz) - a; e = Math.atan2(Math.sin(e), Math.cos(e)); V.cam.yaw += e * 0.08; } const c = V.cam.yaw; await B.step((dx * Math.cos(c) - dz * Math.sin(c)) * m, (-dx * Math.sin(c) - dz * Math.cos(c)) * m, o); };
  B.steer = steer;
  /** With a torch in the wind: umbrella up from the first breath of it to the last. */
  const windy = () => { const t = V.fire.phase, want = P().torch && t > 3.4 && t < 7.15 && V.fire.exposed(P().pos.x, P().pos.z) > 0.1; if (P().torch && D.settings.umbrellaToggle && want !== P().shield && P().state === 'ground' && B.n - (B.flip ?? 0) > 4) { B.flip = B.n; tap('jump'); } return want; };
  /** Opens the umbrella if it is shut, in whichever way the settings ask for. */
  const open = () => { if (P().state === 'air' && B.n - (B.flip ?? 0) > 3) { B.flip = B.n; tap('jump'); } return true; };
  B.go = async (x, z, near = 0.9, o = {}) => {
    for (let tries = 0; tries < 7; tries++) {
      if (V.talk.active || V.mode !== 'play') return false; const r = B.route(x, z, near); if (r.short > 1.2) { B.lost.push(`to (${x.toFixed(1)}, ${z.toFixed(1)}) from ${at()}, ${r.short.toFixed(1)} m short`); if (r.path.length < 3) { avoid.length = 0; await B.wait(1.5); if (tries > 3) return false; continue; } }
      const path = r.path; let i = 0, t = 0, lx = P().pos.x, lz = P().pos.z, stuck = 0; const T = path.length * C * 0.6 + 14;
      while (t < T) {
        if (B.shaken) { B.shaken = false; if (tries) tries--; break; }
        const p = P().pos; if (hyp(p.x - x, p.z - z) < near + (o.slack ?? 0)) return true; if (V.talk.active || V.mode !== 'play' || o.stop?.()) return !!o.stop?.();
        for (let j = Math.min(path.length - 1, i + 14); j >= i; j--) if (hyp(path[j][0] - p.x, path[j][1] - p.z) < 0.75) { i = Math.min(j + 1, path.length - 1); break; } let k = i; while (k < path.length - 1 && k < i + 9 && clear([p.x, p.z], path[k + 1])) k++; const q = path[k], left = (path.length - i) * C; if (k === path.length - 1 && hyp(q[0] - p.x, q[1] - p.z) < 0.5) break;
        const up = q[2] - p.y > 0.4 && hyp(q[0] - p.x, q[1] - p.z) < 1.6 && P().state === 'ground' && !P().torch; if (up) tap('jump'); await steer(q[0], q[1], { sprint: left > 7 && !P().torch && !o.walk && P().state === 'ground', jump: windy() }); t += DT;
        if (++stuck >= 30) { const m = hyp(p.x - lx, p.z - lz); lx = p.x; lz = p.z; stuck = 0; if (m < 0.3 && P().state !== 'act' && P().state !== 'mantle') { B.wedged.push(at() + ` → (${x.toFixed(0)}, ${z.toFixed(0)}) aim ${q[0].toFixed(1)},${q[1].toFixed(1)} i${i} k${k}/${path.length} v${P().speed.toFixed(2)} yaw${P().yaw.toFixed(2)} act ${D.current()?.id ?? '-'} frozen ${P().frozen} col ${P().col?.t ?? '-'} hit ${JSON.stringify((() => { const c = D.pushOut({ x: p.x + Math.sin(P().yaw) * 0.25, z: p.z + Math.cos(P().yaw) * 0.25 }, 0.32, p.y, p.y + 1.7); return c && [c.t, c.x, c.z, c.r ?? c.hx, c.y0, c.y1, c.tag]; })())}`); avoid.push({ x: p.x + Math.sin(P().yaw) * 0.6, z: p.z + Math.cos(P().yaw) * 0.6, r: 0.75, t: B.n + 900 }); const s = Math.random() < 0.5 ? 1 : -1, a = P().yaw + s * 1.9; if (!P().torch) tap('jump'); for (let j = 0; j < 22; j++) await steer(p.x + Math.sin(a) * 4, p.z + Math.cos(a) * 4, { still: true }); break; } }
      }
      const p = P().pos; if (hyp(p.x - x, p.z - z) < near + 0.6) return true;
    }
    return false;
  };

  // ---------------------------------------------------------------------------------------- doing things
  /** Reads and answers until everybody has finished talking. */
  B.chat = async () => {
    const lines = []; let n = 0; while (V.talk.active && n++ < 900) {
      const l = V.talk.live; if (l.ask) { await B.wait(0.2); if (!V.talk.live?.ask) continue; const o = l.ask.opts.map((q) => q[0]), i = B.opts.pick?.(o) ?? 0; lines.push('> ' + o[i]); const b = document.querySelectorAll('.talk .opts button, .talk .choices button, .talk button'); if (B.opts.dom && b[i]) b[i].click(); else V.talk.pick(i); await B.step(); }
      else { if (l.line && lines[lines.length - 1] !== l.line.t[0]) lines.push(l.line.t[0]); await B.wait(B.opts.read ?? 0.25); tap('act'); if (V.talk.active) V.talk.press(); await B.step(); }
    } if (n >= 900) say('!! conversation never ended', lines.slice(-3).join(' | ')); return lines;
  };
  /** Until the player may move again. */
  B.settle = async (s = 30) => { for (let i = 0; i < s / DT; i++) { if (V.talk.active) await B.chat(); if (V.mode === 'play' && !V.scene.on && !P().frozen && !P().goal && P().state !== 'act' && P().state !== 'mantle' && P().state !== 'roll') { if (i > 6) return true; } if (V.mode === 'ending') return true; await B.step(); } say('!! did not settle', at(), V.mode, 'scene', V.scene.on, 'frozen', P().frozen); return false; };
  B.use = async (id, o = {}) => {
    const a = D.actById(id), q = new V3(); if (!a) { say('!! no such thing', id); return false; } let r = o.near ?? Math.max(0.8, Math.min(a.r * 0.62, a.r - 0.5));
    for (let n = 0; n < 7; n++) {
      if (a.when && !a.when()) { say('!! cannot', id, 'just now,', at()); return false; } a.at(q); await B.go(q.x, q.z, r, o); a.at(q); for (let i = 0; i < 8; i++) { if (D.current()?.id === id) break; await steer(q.x, q.z, { m: 0.25, jump: windy() }); } await B.step(0, 0, { jump: windy() }); await B.step(0, 0, { jump: windy() });
      if (D.current()?.id === id) { tap('act'); await B.step(); if (o.raw) return true; await B.settle(); return true; } const c = D.current()?.id; if (c) B.crowd = (B.crowd ?? 0) + 1; r = Math.max(0.35, r * 0.78); await B.wait(0.4); if (n === 5) say('  hard to reach', id, 'offered', c, at());
    } say('!! could not use', id, 'offered', D.current()?.id, at()); return false;
  };
  B.talkTo = async (id, o) => { const n = V.cast.people[id]; for (let i = 0; i < 4; i++) { if (await B.use('talk.' + id, { near: 1.7, ...o })) return true; await B.wait(2); } return false; };

  /** From somewhere high to somewhere low, by umbrella. */
  B.descend = async (x, z) => { for (let n = 0; n < 6 && P().pos.y - h(P().pos.x, P().pos.z) > 2.5; n++) { const y0 = P().pos.y; for (let i = 0; i < 60 && P().state === 'ground'; i++) await steer(x, z, { sprint: true }); if (P().state === 'ground') { tap('jump'); await steer(x, z); } for (let i = 0; i < 12; i++) await steer(x, z); for (let i = 0; i < 1500 && P().state !== 'ground' && P().state !== 'swim' && P().state !== 'roll'; i++) await steer(x, z, { jump: open() }); if (Math.abs(P().pos.y - y0) < 0.5) for (let i = 0; i < 30; i++) await steer(P().pos.x + Math.random() * 8 - 4, P().pos.z + Math.random() * 8 - 4); } };
  /** By fern, neck and rearing up. */
  B.nestByNeck = async () => {
    if (P().hand.kind !== 'fern' && !(await B.use('ferns'))) return false; const b = V.ride.b; for (let i = 0; i < 5 && V.ride.st === 'free'; i++) { await B.go(b.pos.x, b.pos.z, 17); await B.wait(0.4); if (D.current()?.id !== 'call') { say('  the matriarch is not offered:', D.current()?.id, b.dist().toFixed(0) + ' m'); await B.wait(1); continue; } tap('act'); await B.step(); await B.settle(); }
    if (!(await B.until(() => V.ride.st === 'bow' && V.ride.t > 1.7, 60))) { say('!! she never bowed', V.ride.st, at()); return false; } await B.wait(1.5); if (!(await B.use('mount', { raw: true, near: 1.2 }))) return false; await B.wait(1.5); say('  up on the matriarch');
    const t0 = B.n; while (V.ride.st === 'ride' && B.n - t0 < 90 * 30) await steer(61.6, -32, {}); if (!(await B.until(() => V.ride.st === 'top' && V.ride.t > 2.8, 60))) { say('!! never got to the top', V.ride.st, at()); return false; } if (D.current()?.id !== 'stepoff') { say('!! no way off', D.current()?.id); return false; } tap('act'); await B.step(); await B.until(() => P().state === 'ground', 6); return true;
  };
  /** By geyser and umbrella. */
  B.nestBySteam = async () => {
    const [nx, nz] = D.AT.pinnacle, top = h(nx, nz) + 25, l = V.lifts.filter((q) => q.v > 8).sort((a, b) => hyp(a.x - nx, a.z - nz) - hyp(b.x - nx, b.z - nz))[0]; if (!l) { say('!! no geyser'); return false; }
    for (let n = 0; n < 8; n++) {
      await B.go(l.x + 1.6, l.z + 1.2, 0.8); await B.until(() => l.pulse() < 0.5, 12); await B.until(() => l.pulse() > 0.62, 12); const run = 10; for (let i = 0; i < run; i++) await steer(l.x, l.z); tap('jump'); for (let i = 0; i < 9; i++) await steer(l.x, l.z, { jump: true }); let peak = 0;
      for (let i = 0; i < 60 * 30; i++) { const p = P().pos; peak = Math.max(peak, p.y); if (P().state === 'ground' && i > 20) break; const up = p.y > top + 1.2 + hyp(p.x - nx, p.z - nz) * 0.24; if (B.high || up) { B.high = true; const d = hyp(p.x - nx, p.z - nz); if (d < 1.1 && p.y - top < 4) { if (P().state === 'glide' && D.settings.umbrellaToggle) tap('jump'); await B.step(); } else await steer(nx, nz, { jump: open() }); } else { const a = (i / 30) * 1.5; await steer(l.x + Math.cos(a) * 1.1, l.z + Math.sin(a) * 1.1, { jump: open() }); } }
      B.high = false; if (P().pos.y > top - 1.2 && hyp(P().pos.x - nx, P().pos.z - nz) < 4) return true; say(`  steam, try ${n + 1}: peak ${peak.toFixed(1)} of ${top.toFixed(1)}, now ${at()}`);
    } return false;
  };
  /** Up the great tree, one shelf at a time. */
  B.climbTree = async () => {
    const y0 = h(...D.AT.plot), S = Array.from({ length: 21 }, (_, i) => D.treeStep(i)); let falls = 0; for (let n = 0; n < 90; n++) {
      const p = P().pos; let on = -1; for (let i = 0; i < 21; i++) if (hyp(S[i][0] - p.x, S[i][2] - p.z) < (i === 20 ? 2.2 : 1.35) && Math.abs(y0 + S[i][1] - p.y) < 0.5) on = i; if (on === 20) { say(`  top of the tree, ${falls} falls`); return true; }
      if (on < 0) { if (p.y > y0 + 1.6) { await B.descend(S[0][0] + 5, S[0][2] + 5); } falls++; const o = Math.atan2(S[0][2] - D.AT.plot[1], S[0][0] - D.AT.plot[0]); await B.go(S[0][0] + Math.cos(o) * 1.9, S[0][2] + Math.sin(o) * 1.9, 0.5); } const q = S[on + 1];
      for (let i = 0; i < 5; i++) await steer(q[0], q[2]); tap('jump'); for (let i = 0; i < 70; i++) { const d = hyp(q[0] - P().pos.x, q[2] - P().pos.z); await steer(q[0], q[2], { m: d < 0.35 ? 0 : 1, jump: i < 9, still: true }); if (i > 5 && (P().state === 'ground')) break; } for (let i = 0; i < 20 && hyp(q[0] - P().pos.x, q[2] - P().pos.z) > 0.4 && P().state === 'ground'; i++) await steer(q[0], q[2], { m: 0.4 });
    } say('!! the tree won', at(), falls, 'falls'); return false;
  };

  // ---------------------------------------------------------------------------------------- the machine
  B.travel = async (i) => {
    if (V.era === i) return true; const from = V.era; if (P().hand.kind === 'torch') V.fire.k = V.fire.k; if (!(await B.use('board', { raw: true }))) return false; if (!(await B.until(() => V.mode === 'machine', 5))) { say('!! did not sit down', at()); return false; } await B.wait(1.3); const T = V.travel;
    if (!T.allowed(i)) { say(`  the machine will not go to ${i}`, 'pieces', V.save.shards.length); document.querySelectorAll('.panel .em')[i].click(); await B.wait(1); document.querySelector('.stepout').click(); await B.settle(); return false; }
    if (B.opts.lever ?? Math.random() < 0.5) { const s = Math.sign(i - T.s); await B.until(() => (i - T.s) * s < 0.32, 90, s, 0); await B.until(() => !T.moving, 12); if (V.era !== i) { say('  lever stopped at', V.era, 'instead of', i); document.querySelectorAll('.panel .em')[i].click(); } } else document.querySelectorAll('.panel .em')[i].click();
    if (!(await B.until(() => V.era === i && !T.moving, 40))) { say('!! never arrived in', i, 's', T.s.toFixed(3), 'era', V.era); return false; } await B.wait(0.6); document.querySelector('.stepout').click(); await B.settle(); B.trips.push([from, i]); say(`→ age ${i}`); return true;
  };

  // ---------------------------------------------------------------------------------------- what the game asks for, done
  const does = {
    island: async () => { const [x, z] = D.AT.island; await B.go(x, z, 1.1); await B.wait(2.5); },
    tin: () => B.talkTo('penhallow'), tea: () => B.talkTo('penhallow'), bury: () => B.use('bury'), plant: () => B.use('plant'), seed: () => B.use('seed'),
    nest: async () => { const ok = B.opts.steam ? (await B.nestBySteam()) || (await B.nestByNeck()) : await B.nestByNeck(); if (!ok) return false; await B.wait(1); if (!V.save.shards.includes(0)) { const s = V.story.shards[0].position; for (let i = 0; i < 60 && !V.save.shards.includes(0); i++) await steer(s.x, s.z, { m: 0.4 }); } await B.settle(); await B.wait(1); await B.descend(0, 0); await B.settle(); },
    hazel: () => B.talkTo('hazel'), torch: async () => { const p = P().pos, l = ['torch', ...(V.save.f.hearths ?? []).map((i) => 'relight' + i)].map((id) => { const q = D.actById(id).at(new V3()); return [hyp(q.x - p.x, q.z - p.z), id]; }).sort((a, b) => a[0] - b[0]); await B.use(l[0][1]); },
    ice: async () => { if (V.save.f.melted) { const s = V.story.shards[1].position; await B.go(s.x, s.z, 1.2); await B.wait(2.5); } else { await B.byHearths(D.actById('melt').at(new V3())); if (V.fire.k > 0.02) { await B.use('melt', { near: 2.2 }); await B.wait(4); } } },
    beacon: async () => { await B.byHearths(D.actById('beacon').at(new V3())); if (V.fire.k > 0.02) { await B.use('beacon', { near: 1.9 }); await B.wait(1); await B.settle(40); } },
    seven: () => B.talkTo('seven'), climb: async () => { if (!(await B.climbTree())) return; await B.wait(2.5); const s = V.story.shards[4].position; for (let i = 0; i < 60 && !V.save.shards.includes(4); i++) await steer(s.x, s.z, { m: 0.3 }); await B.settle(); await B.descend(0, 0); await B.settle(); }, phono: async () => { await B.use('wax2'); },
  };
  /** Hearths on the way are lit as they are passed, because that is what they are for. */
  B.byHearths = async (q) => { for (let n = 0; n < 5; n++) { if (V.fire.k <= 0.02 || V.mode !== 'play') return; const p = P().pos, l = [0, 1, 2, 3, 4].filter((i) => !(V.save.f.hearths ?? []).includes(i)).map((i) => { const a = D.actById('hearth' + i).at(new V3()); return [hyp(a.x - p.x, a.z - p.z), i, hyp(a.x - q.x, a.z - q.z)]; }).filter((e) => e[0] < 26 && e[2] < hyp(p.x - q.x, p.z - q.z)).sort((a, b) => a[0] - b[0]); if (!l.length || !(await B.use('hearth' + l[0][1]))) return; } };
  /** Things nobody has to do. */
  B.extra = {
    thimble: async () => { if (V.era === 0 && V.save.f.thimble == null) await B.use('thimble'); }, wax1: async () => { if (V.era === 0) await B.use('wax1'); },
    hand: async () => { if (V.era === 1 && !V.save.f.hand) { P().hand.kind && V.save.f.beacon; await B.use('ochre'); await B.use('hand'); } },
    people: async () => { for (const [id, n] of Object.entries(V.cast.people)) if (n.era === V.era && !V.save.said.includes('met.' + id)) { await B.talkTo(id); await B.wait(0.5); } },
    letter: async () => { if (V.save.f.letter !== 'have') return; await B.wait(0.2); tap('journal'); await B.step(); for (let i = 0; i < 40 && !document.querySelector('.letter button'); i++) { V.paused = true; await sleep(30); const tabs = [...document.querySelectorAll('[role=tab]')]; tabs[(i >> 2) % Math.max(1, tabs.length)]?.click(); } const b = document.querySelector('.letter button'); if (!b) { say('!! no letter in the journal'); tap('back'); await sleep(400); return; } b.click(); await sleep(500); await B.wait(0.5); const l = await B.chat(); say('  read the letter,', l.length, 'lines'); await B.settle(); },
    lantern: async () => { if (V.save.f.lantern === 'have' && V.era === B.opts.lantern) { await B.use('hang' + V.era, { near: 3.2 }); say('  lantern', V.save.f.lantern); } }, cup: async () => { if (V.era === 5) await B.use('cup'); },
  };
  /** Which age next: the list first, then wherever something is missing. */
  B.next = () => { const f = V.save.f, s = V.save.shards, l = B.opts.order ?? []; while (l.length) { const i = l.shift(); if (i !== V.era) return i; } if (f.wax2) return 2; if (s.length >= 5) return 5; const want = []; for (const i of [0, 1, 2, 3, 4]) if (!s.includes(i)) { if (i === 3 && !f.buried) want.push(2); else if (i === 4 && !f.planted) want.push(f.seed ? 2 : 0); else want.push(i); } return want.find((i) => i !== V.era) ?? 2; };
  B.play = async (max = 80 * 60) => {
    B.busy = true; const t0 = B.n; let same = 0, last = ''; const side = new Set(); try {
      while ((B.n - t0) * DT < max) {
        if (V.mode === 'ending' || V.ending.on) { say('the ending'); return 'ending'; } await B.settle(); if (V.mode === 'ending') continue; for (const e of B.opts.extra ?? []) { const k = e + V.era; if (!side.has(k)) { side.add(k); if (B.extra[e]) await B.extra[e](); } } if (B.opts.lantern === V.era) await B.extra.lantern(); await B.wait(0.3);
        const g = V.story.goal?.key, st = [g, V.era, V.save.shards.length, JSON.stringify(V.save.f).length].join(); same = st === last ? same + 1 : 0; last = st; if (same > 5) { say('!! going round in circles at', g, at()); return 'circles'; } if (!same) say('goal:', g, '—', at());
        if (B.opts.until?.(g)) return 'until'; if (['leave', 'needtin', 'needtree', 'gohome', 'shore'].includes(g)) { const n = g === 'gohome' ? 2 : g === 'shore' ? 5 : B.next(); await B.travel(n); } else if (does[g]) await does[g](); else { say('!! nobody knows how to', g); return 'unknown ' + g; }
      } return 'time';
    } finally { B.busy = false; inp.script = null; }
  };
  B.state = () => ({ t: Math.round(B.n * DT), era: V.era, goal: V.story.goal?.key, shards: V.save.shards.join(''), f: V.save.f, causes: V.save.causes, finds: V.save.finds, visited: V.save.visited, stats: V.save.stats, fights: B.fights.length, beaten: B.fights.filter((f) => f[5] === 'lost').length, wedged: B.wedged.length, lost: B.lost.length, frames: B.frames, mode: V.mode });
})();
