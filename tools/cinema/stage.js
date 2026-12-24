/**
 * What every scene of the film needs: a clock that only moves when a picture has been taken, ways of moving a camera, and
 * a few words for putting people where they are wanted. Runs inside the page of the game, before the scenes do.
 */
(() => {
  const G = VOA, THREE = G.dev.THREE, P = () => G.player, inp = G.dev.inp, TAU = Math.PI * 2, { sin, cos, min, max, abs, hypot, atan2 } = Math;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); }, out = (t) => 1 - (1 - clamp(t)) ** 3, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  const h = (x, z) => G.terrain.h(x, z), W = () => G.iceY ?? G.dev.U.uWater.value;
  /** Through a row of places, [time, x, y, z …], without a corner. */
  const path = (pts, t) => { if (t <= pts[0][0]) return pts[0].slice(1); const n = pts.length - 1; if (t >= pts[n][0]) return pts[n].slice(1); let i = 0; while (t > pts[i + 1][0]) i++; const a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(n, i + 2)], k = (t - b[0]) / (c[0] - b[0]), T = c[0] - b[0]; return b.slice(1).map((_, j) => { j++; const m0 = i ? ((c[j] - a[j]) / (c[0] - a[0])) * T : (c[j] - b[j]), m1 = i < n - 1 ? ((d[j] - b[j]) / (d[0] - b[0])) * T : (c[j] - b[j]), q = k * k, r = q * k; return (2 * r - 3 * q + 1) * b[j] + (r - 2 * q + k) * m0 + (-2 * r + 3 * q) * c[j] + (r - q) * m1; }); };
  /** Somebody is holding the camera, and breathing. */
  const wob = (t, k = 1, s = 0) => [(sin(t * 1.3 + s) * 0.5 + sin(t * 2.17 + 1.3 * s) * 0.3 + sin(t * 4.9 + s * 2) * 0.09) * 0.014 * k, (sin(t * 1.07 + 2 + s) * 0.5 + sin(t * 2.6 + s) * 0.3 + sin(t * 5.3 + s) * 0.09) * 0.012 * k, (sin(t * 0.9 + 4 + s) * 0.5 + sin(t * 1.9 + s * 3) * 0.3) * 0.012 * k];
  /** A place at a distance `d` from another one, `a` round it and `up` above it. */
  const round = (x, y, z, a, d, up) => [x + sin(a) * d, y + up, z + cos(a) * d];
  /** Not under the ground, nor under the water. */
  const dry = (e, k = 0.35) => { e[1] = max(e[1], h(e[0], e[2]) + k, W() + 0.25); return e; };

  const N = { x: 0, y: 0 }, meet = G.brolly.meet.bind(G.brolly);
  /** Where something is on the lawn of the house, seen from its front door. */
  const HY = atan2(51, 20), lawn = (u, v) => [-51 + u * cos(HY) + v * sin(HY), -20 - u * sin(HY) + v * cos(HY)];
  const S = (window.S = {
    G, THREE, TAU, clamp, lerp, smooth, ease, out, mix, path, wob, round, dry, h, W, N, lawn, HY,
    /** Another age, with nobody in it who wants an argument. */
    age(e, foes = 'off') { G.setSetting('quality', 'high'); G.setSetting('foes', foes); G.travel.s = e; G.setEra(e); G.s = e; G.mode = 'play'; G.eye = null; if (foes === 'on') G.save.f.giants = {}; G.foes.muster(e); G.giants.muster(e); if (foes === 'off') for (const f of G.foes.all) { f.pack.beaten = true; f.set('gone'); } G.mounts.reset(); G.flight.reset(); G.ride.reset(); G.brolly.reset(); G.cast.restore(); G.r.fx.fade.value = 0; S.friend?.hide(); S.with = S.saying = null; P().stand?.(); P().frozen = false; S.hide(false); P().set?.('ground'); const I = P().idle; I.fid.cur = null; I.fid.wait = 1e9; I.nap = 1e9; I.aim = I.turn = 0; },
    put(x, z, yaw, y) { P().place(x, z, yaw, y); G.cam.yaw = yaw + Math.PI; G.cam.snap(); },
    /** Lets some time pass that nobody sees. */
    wait(sec, s = N, f = null, dt = 1 / 60) { inp.script = s ?? N; for (let t = 0; t < sec - 1e-6; t += dt) { f?.(t); G.step(dt); S.beside(dt); } inp.script = null; },
    /** The sun is where it is wanted: `q` is the direction it shines from, `el` how high it stands. */
    sun(q, el = 0.6) { G.dev.U.uSunDir.value.set(sin(q) * cos(el), sin(el), cos(q) * cos(el)); G.r.staticDirty = true; },
    until(f, sec, s = N) { inp.script = s; let t = 0; for (; t < sec && !f(); t += 1 / 60) G.step(1 / 60); inp.script = null; return t < sec; },
    act(id) { const a = G.dev.actById(id); a.at(P().pos.clone()); a.run(); }, tap: (b) => inp.tap(b), key(b, on) { inp.src.kb[b] = on; }, steer(s) { inp.script = s; },
    habit(id) { const I = P().idle; I.fid.since = 60; I.fid.play(I.list.find((q) => q.id === id)); },
    /** One of the big ones, wide awake, in the given act of the argument, and Merryn in front of it. */
    giant(e, { act = 2, far = 7.5, side = 0, hp = 0.3 } = {}) {
      S.age(e, 'on'); const g = G.giants.here; let q = g.ahead(8); S.put(q.x, q.z, g.yaw + Math.PI); S.wait(0.5); g.ready(); g.begin(); g.cool = 99; S.wait(0.8); g.phase = act; g.hp = g.max * hp; g.pos.x = g.home.x; g.pos.z = g.home.z; g.yaw = g.home.yaw; g.leave(); g.moor?.(); q = g.ahead(g.moor ? 13 : far); S.put(q.x + cos(g.yaw) * side, q.z - sin(g.yaw) * side, g.yaw + Math.PI); g.set('stalk'); g.cool = 99; S.wait(2.5); return g; },
    trick(g, id) { g.last = id; g.set('act', g.tricks.find((k) => k.id === id).run()); },
    /** Nothing can happen to anybody. */
    safe(yes = true) { G.brolly.meet = yes ? () => 'miss' : meet; },
    /** Somebody to do it with. There is only one person here who can act, so whatever the other one does is done first, and kept… */
    learn(sec, s = N, f = null) { const q = [], H = 1 / 240; inp.script = s; for (let t = 0; t < sec - 1e-6; t += H) { f?.(t); G.step(H); q.push(new Float32Array(G.dev.Friend.tell(0).buffer, 4).slice()); } inp.script = null; return q; },
    /** … and then shown again, by somebody with better taste in coats, while Merryn does something else. `perch` is what they sit on, if it moves. */
    twin(q, perch = null) { const F = (S.friend ??= new G.dev.Friend()), w = (S.with = { F, q, at: 0, perch }); F.tape = { read: () => q[min(q.length - 1, Math.floor(w.at * 240 + 1e-6))], age: 0, clear() {}, put() {} }; F.perch = perch; return w; },
    beside(dt) { const w = S.with; if (!w) return; w.at += dt; w.F.perch = w.perch; w.F.update(dt); },
    /** Something said without a word, by whoever is acting. */
    say(id) { const s = G.dev.SIGNS.find((k) => k.id === id); S.saying = { s, t0: G.time }; P().human.feel(s.face, s.dur); G.signs.pose = (p) => { const q = S.saying; if (!q) return 0; const t = G.time - q.t0, k = ease(smooth(0, 0.2, t) * (1 - smooth(q.s.dur - 0.4, q.s.dur, t))); if (k <= 0) return 0; q.s.do(p, t, k, q.side ?? -1, false, [0, 0, 1]); return 15; }; return S.saying; },
    /** Something to be heard that the game would not have made a noise about. */
    note(k, n, o = {}) { S.told?.(k, n, o); },
    hide(b = true) { P().human.root.visible = !b; P().umb.group.visible = !b; },
  });

  /** The year on the dial. */
  const YEARS = [-66e6, -12000, 1899, 2140, 802701, 30e6]; S.year = (s) => { const i = max(0, min(4, Math.floor(s))), t = s - i, k = (y) => Math.sign(y - 1899) * Math.log10(1 + abs(y - 1899)), a = k(YEARS[i]), v = a + (k(YEARS[i + 1]) - a) * t; return Math.round(1899 + Math.sign(v) * (10 ** abs(v) - 1)); };

  // ------------------------------------------------------------------------------------------------ taking pictures
  const FPS = 60, DISC = Array.from({ length: 48 }, (_, i) => { const r = Math.sqrt((i + 0.5) / 48), a = i * 2.399963; return [r * cos(a), r * sin(a)]; });
  const halton = (i, b) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
  /** The camera at one moment of a scene, seen through one corner of its lens. */
  const aim = (c, j, n, hh) => {
    const e = c.eye, l = c.look, d = [l[0] - e[0], l[1] - e[1], l[2] - e[2]], D = hypot(...d) || 1, f = d.map((v) => v / D), r0 = hypot(f[2], f[0]) || 1, R = [-f[2] / r0, 0, f[0] / r0], U = [R[1] * f[2] - R[2] * f[1], R[2] * f[0] - R[0] * f[2], R[0] * f[1] - R[1] * f[0]], F = c.focus ?? D, fov = c.fov ?? 45, ap = c.ap ?? 0, cr = cos(c.roll ?? 0), sr = sin(c.roll ?? 0);
    const px = (2 * F * Math.tan((fov * Math.PI) / 360)) / hh, ax = (halton(j, 2) - 0.5) * px, ay = (halton(j, 3) - 0.5) * px, k = DISC[Math.floor((j + 0.5) * (48 / n)) % 48], ox = k[0] * ap, oy = k[1] * ap, at = (i) => e[i] + f[i] * F + R[i] * ax + U[i] * ay; G.r.camera.up.set(U[0] * cr + R[0] * sr, U[1] * cr + R[1] * sr, U[2] * cr + R[2] * sr);
    G.eye = [e[0] + R[0] * ox + U[0] * oy, e[1] + R[1] * ox + U[1] * oy, e[2] + R[2] * ox + U[2] * oy, at(0), at(1), at(2), fov];
  };
  const view = document.querySelector('#view');
  /** Everything the game would have made a noise about, and when. */
  const ears = []; let now = 0; S.ears = ears;
  S.listen = () => { if (S.deaf) return; S.deaf = true; const at = (o) => (o && o.at ? { ...o, at: { x: o.at.x, y: o.at.y, z: o.at.z } } : { ...o }), note = (k, n, o) => { if (S.rolling) { const q = at(o); delete q.to; ears.push([+now.toFixed(3), k, n, q]); } }; S.told = note; const mix = { ctx: { get currentTime() { return now; }, state: 'running' }, play: (n, o) => { note('p', n, o); return null; }, loop: (key, n, g, o) => { if (g > 0.02) note('l', n, { ...o, g, key }); }, ready() {}, levels() {}, panner: () => ({ connect() {}, disconnect() {} }), world: null }; const mu = { bell: (i, n, g, o) => note('b', i, { ...o, n, g }), sting: async () => 6, prepare: async () => {}, scale: [0, 2, 4, 7, 9], shift: 0, hushTill: 0 }; G.dev.wire(mix, mu); const D = new G.dev.Duel(mix, mu); S.duel = D; };

  /**
   * Films one scene. The valley moves in steps of 1/240 of a second, whatever happens, because hair and cloth do not like it any
   * other way; slow motion is fewer of them to a picture. While the shutter is open every step is looked at, so what is fast is
   * smeared as it would be on film. `sink` gets each finished picture; with `every` above 1 only some are taken, for looking at.
   */
  S.film = async (name, { w, h: hh, sink, every = 1, looks, from, till, plate }) => {
    const c = window.SCENES[name], L = (S.lens ??= new Lens(w, hh)), SUB = 4, H = 1 / (FPS * SUB); G.paused = true; document.querySelector('#ui').style.display = 'none'; G.gustOn = () => 0; inp.script = N; S.listen(); ears.length = 0; S.rolling = false; S.safe(); const st = {}; Object.assign(st, (await c.set?.(S, st)) ?? {}); for (const g of G.giants.list) { g.veil = 0; g.u.uVeil.value.w = 0; } const n = Math.round(c.sec * FPS), cams = []; from ??= c.from ?? 0; S.rolling = true; let acc = 0, taken = 0;
    const develop = async (c, i, t, st) => { const post = { seed: (i % 97) * 13.7, ...(c.post?.(S, t, st) ?? {}) }, x = L.x; x.clearRect(0, 0, w, hh); if (c.ink) { x.save(); x.scale(w / 1920, w / 1920); c.ink(S, x, t, st); x.restore(); } L.fresh = true; await sink(L.end(post), i); };
    for (let i = 0; i < n; i++) {
      const t = i / FPS; if (till && t > till) break; if (c.plates) { if (t < from || i % every) continue; await Promise.all(c.plates.map(async (p, j) => L.plate(j, await plate(p, i)))); L.begin(); c.mix(S, L, t, st); await develop(c, i, t, st); taken++; continue; } acc += (c.speed?.(t, st) ?? 1) * SUB; const steps = Math.floor(acc + 1e-6), k = max(1, steps), shoot = t >= from && i % every === 0; acc -= steps; let m = 0, E = 1, cam = null; for (let s = 0; s < k; s++) {
        const ts = t + s / k / FPS; now = ts; if (steps) { await c.each?.(S, ts, st, H); G.step(H); S.beside(H); S.duel?.update?.(H); } cam = c.cam(S, ts, st, 1 / FPS / k); if (!shoot) continue; if (!s) { m = looks ?? c.looks ?? (cam.ap ? 16 : 6); E = m > 1 ? max(1, Math.round(k * (c.open ?? 0.5))) : 1; L.begin(); } if (s < E) for (let j = Math.floor((m * s) / E); j < Math.floor((m * (s + 1)) / E); j++) { aim(cam, m > 1 ? j : 0, m, hh); G.draw(); L.add(view, 1 / m); }
      }
      if (shoot) { await develop(c, i, t, st); taken++; }
      if (i % 3 === 0) { const e = cam.eye, l = cam.look; cams.push([+t.toFixed(3), ...e.map((v) => +v.toFixed(2)), ...l.map((v) => +v.toFixed(2))]); }
    }
    S.rolling = false; inp.script = null; c.end?.(S, st); G.r.camera.up.set(0, 1, 0); return { n, taken, sec: c.sec, ears: ears.slice(), cams };
  };

  // ------------------------------------------------------------------------------------------------ lettering
  /** Two lines, the second in the other language. `k` 0..1 fades them; they drift a little while they stand. */
  S.words = (x, a, b, k, o = {}) => {
    if (k <= 0) return; const X = o.x ?? 960, Y = o.y ?? 760, s = o.size ?? 74; x.save(); x.globalAlpha = clamp(k); x.textAlign = o.align ?? 'center'; x.textBaseline = 'alphabetic'; x.shadowColor = 'rgba(4,16,30,.62)'; x.shadowBlur = 26; x.shadowOffsetY = 3; const sp = lerp(o.wide ?? 5, (o.wide ?? 5) + 2.2, o.drift ?? 0); x.letterSpacing = `${sp.toFixed(2)}px`;
    x.font = `800 ${s}px Besley`; x.fillStyle = o.hex ?? '#fbf7ea'; for (let i = 0; i < 2; i++) x.fillText(a, X, Y); if (b) { x.letterSpacing = `${(sp * 0.55).toFixed(2)}px`; x.font = `italic 400 ${Math.round(s * 0.54)}px "Old Standard TT"`; x.shadowColor = 'rgba(4,16,30,.8)'; x.shadowBlur = 14; x.shadowOffsetY = 1; x.fillStyle = o.hex2 ?? '#fbe9b0'; for (let i = 0; i < 4; i++) x.fillText(b, X, Y + s * 0.78); } x.restore();
  };
  /** In, stay, out. */
  S.stay = (t, a, b, i = 0.35, o = 0.35) => smooth(a, a + i, t) * (1 - smooth(b - o, b, t));
})();
