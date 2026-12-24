/** The scenes of the film. `set` prepares, `each` directs, `cam` looks, `ink` writes, `post` develops. Times are in seconds from the first picture of the scene. */
{
  const { sin, cos, min, max, abs, hypot, atan2, PI } = Math, V = (x = 0, y = 0, z = 0) => new S.THREE.Vector3(x, y, z), P = () => S.G.player;
  /** Merryn at the tea table, with the cup in hand; `teaT` says how far it has been raised. */
  const atTable = () => { const { G } = S, [tx, tz] = S.lawn(5.6, 8.8), a = -0.8, b = 0.6, x = tx + cos(S.HY) * a + sin(S.HY) * b, z = tz - sin(S.HY) * a + cos(S.HY) * b, y = S.h(x, z), p = P(); p.set('ground'); p.sit({ pos: V(x, y, z), yaw: atan2(tx - x, tz - z), h: 0.46 }); p.t = 1; p.pos.set(x, y, z); G.brolly.out = true; G.brolly.teaT = 2.45; return { x, y, z, tx, tz, yaw: atan2(tx - x, tz - z) }; };
  const cup = (v) => { const B = S.G.brolly; B.teaT = v <= 0 ? 2.45 : 3.4 + 0.5 * v; S.G.r.fx.fade.value = 0; };

  const clampK = (v) => min(1, max(0, v)), year = (v, l) => (abs(v) < 1e4 ? String(abs(v)) : abs(v).toLocaleString(l));
  /** The six that can be ridden, in their own age, with Merryn on their back; put down where the picture is wanted, facing `yaw`. */
  const BEAST = { trike: [0, (C) => C.trikes[0], 2.9, 1.45], mammoth: [1, (C) => C.mammoths[0], 3.3, 0.5], horse: [2, (C) => C.horse, 1.6, 1.45], elephant: [3, (C) => C.elephant, 3.1, 0.5], stag: [4, (C) => C.stag, 1.7, 1.45], crab: [5, (C) => C.crabs.find((k) => k.s > 2), 3.1, 1.45] };
  const upon = (id, x, z, yaw) => {
    const { G } = S, [e, who, r, side] = BEAST[id]; S.age(e); const b = who(G.cast), M = G.mounts, a = b.yaw + side; S.put(b.pos.x + sin(a) * r, b.pos.z + cos(a) * r, a + PI); S.wait(0.6); S.act('up-' + id); if (!S.until(() => M.st === 'ride', 9)) throw Error('nobody got on the ' + id); S.wait(0.6);
    if (x != null) { b.pos.set(x, S.h(x, z), z); b.yaw = M.yaw = yaw; M.dir = 1; b.place?.(x, z, yaw); } S.G.cam.yaw = M.yaw + PI + (id === 'crab' ? PI / 2 : 0); return b;
  };
  /** How far somebody can run in a straight line before there is something in the way. */
  const clear = (id, x, z, yaw, most = 60) => { const M = S.G.mounts; let l = 0; for (; l < most; l += 1.5) if (l && !M.ok(M.def, M.who, x + sin(yaw) * l, z + cos(yaw) * l)) break; return l; };
  /** Something that happens a single time in a scene. */
  const once = (st, k, when, f) => { if (when && !st['_' + k]) { st['_' + k] = true; f(); } };

  /** An argument with a pack: the first few of them where they are wanted, [round, distance] seen from Merryn, and the rest out of the picture. */
  const brawl = (e, n, yaw, where, id) => {
    S.age(e, 'on'); const { G } = S, k = G.foes.packs[e][n], F = k.foes.filter((f) => !f.boss && (!id || f.k.id === id)), x = k.x, z = k.z; S.put(x, z, yaw); S.wait(0.7); for (const f of G.foes.all) if (f.pack.era === e && !F.includes(f)) f.set('gone'); F.forEach((f, i) => { if (i >= where.length) { f.set('gone'); return; } const [a, r] = where[i], q = yaw + a; f.pos.set(x + sin(q) * r, 0, z + cos(q) * r); f.pos.y = S.h(f.pos.x, f.pos.z); f.yaw = q + PI; }); S.put(x, z, yaw); G.brolly.target = F[0]; return F;
  };
  const swing = (id) => S.G.brolly.start(P(), id);
  /** Somebody large is introduced: the name comes in from the side, on the beat, and stays as long as one dares to look. */
  const card = (x, t, a, b, hex, at) => { if (t < 0) return; const k = S.out(t / 0.22), X = (at?.[0] ?? 120) - 70 * (1 - k) + 14 * t, Y = at?.[1] ?? 196; x.save(); x.globalAlpha = k; x.fillStyle = hex; x.shadowColor = 'rgba(4,16,30,.55)'; x.shadowBlur = 18; x.fillRect(X - 34, Y - 64 + 114 * (1 - k), 9, 114 * k); x.restore(); S.words(x, a, b, k, { x: X, y: Y, align: 'left', size: 80, wide: 5, drift: t }); };
  /** A hand-held camera with something heavy coming down near it. */
  const jolt = (t, k) => [sin(t * 71) * k, sin(t * 83 + 1) * k, sin(t * 77 + 2) * k], plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);

  const join = (x, t) => S.words(x, 'Satu Wi-Fi? Langsung gabung.', 'Same Wi-Fi? Just join.', S.stay(t, 0.1, 4.7, 0.25, 0.3), { x: 130, y: 810, align: 'left', size: 72 });
  /** What one does here, in a word. */
  const verb = (a, b, sec = 1.8) => (_, x, t) => { const k = S.stay(t, 0.03, sec - 0.02, 0.14, 0.12); S.words(x, a, b, k, { x: 110 - 36 * (1 - S.out(t / 0.3)), y: 830, align: 'left', size: 92, wide: 3, drift: t / 2 }); };
  /** Out on the water at the end of time, in an umbrella, with the sun going down; `off` metres along the picture. */
  const afloat = (st, off) => { if (S.G.era !== 5 || !st.home) S.age(5); const { G } = S, s = G.dev.U.uSunDir.value; st.a = atan2(s.x, s.z); st.go = st.a - 1.75; st.home = [-34, 91]; const x = -34 + sin(st.go) * off, z = 91 + cos(st.go) * off; S.put(x, z, st.a); const p = P(); p.pos.y = S.W() - 1; p.set('swim'); S.wait(0.5); S.tap('jump'); S.wait(0.8); S.wait(1.2, { x: 0, y: 0.45 }, () => { G.cam.yaw = st.go + PI; }); st.at = V(p.pos.x - sin(st.go) * off, 0, p.pos.z - cos(st.go) * off); };
  const drift = (st) => { S.G.cam.yaw = st.go + PI; S.steer(S.N); }, sunset = (st, t) => { const p = st.at, a = st.a + PI, d = 7.0, w = S.wob(t, 0.5); return { eye: [p.x + sin(a) * d - cos(st.a) * 0.9 + w[0], S.W() + 0.62 + w[1], p.z + cos(a) * d + sin(st.a) * 0.9 + w[2]], look: [p.x, S.W() + 1.75, p.z], fov: 42 }; };

  /** The same picture in each of the six ages, to be cut into strips: the same steps, the same clock, the same camera, and in each strip somebody who lives there. */
  const LODGER = [['rex', 8.07, 2.76, -2.97], ['mammoth', 4.99, -0.9, 3.1], null, null, ['stag', -1.38, -6.13, 2.2], ['crab', -4.66, -6.57, 2.09]], ARRIVES = [1.8, 3.6, 0, 4.5, 5.4, 6.3];
  const poster = (e) => ({ sec: 12, looks: 4, from: max(0, ARRIVES[e] - 0.4), plate: true, post: () => ({ vig: 0, grain: 0, con: 0, sat: 1 }),
    set(_, st) {
      S.age(e); const { G } = S, who = LODGER[e]; G.time = 640; G.machine.setShards([0, 1, 2, 3, 4]); if (who) { const [id, x, z, yaw] = who; st.at = { x, z, yaw }; if (id === 'rex') { (G.save.f.giants ??= {}).rex = { n: 1, t: 60 }; G.giants.muster(); st.g = G.giants.here; } else { st.b = BEAST[id][1](G.cast); st.b.halt?.(); G.cast.busy.add(st.b); } } if (e === 5) { const q = -1.02; S.sun(q, 0.2); }
      this.hold(st, 0.01); S.put(2.35, -7.75, 2.75 - 0.42); for (let t = 0; t < 3; t += 1 / 60) { S.wait(1 / 60); this.hold(st, 1 / 60); }
    },
    hold(st, dt) { const a = st.at, y = a && S.h(a.x, a.z); if (st.g) { st.g.pos.set(a.x, y, a.z); st.g.body.goal && (st.g.body.goal.wag = 0.5); st.g.yaw = a.yaw; st.g.vx = st.g.vz = 0; } else if (st.b) { const b = st.b; b.pos.set(a.x, y, a.z); b.yaw = a.yaw; b.v = 0; if (b.c) { b.c.guard = 0.55 + 0.45 * sin(S.G.time * 1.7); b.c.update(dt, b.pos, 0, 0, b.yaw); } else { b.place(a.x, a.z, a.yaw); b.look = null; b.update(dt); } } },
    each(_, t, st, dt) { this.hold(st, dt); once(st, 'watch', t > 0.5, () => S.habit('time')); once(st, 'open', t > 6.75, () => { S.habit('parasol'); P().human.feel('smug', 12); }); },
    cam(_, t) { const k = S.ease((t + 1) / 12), w = S.wob(t, 0.4); return { eye: [S.lerp(6.0, 5.4, k) + w[0], S.h(6, -12) + S.lerp(1.0, 1.3, k) + w[1], S.lerp(-13.4, -12.2, k) + w[2]], look: [-3.2, S.h(-1.5, 6) + 3.6, 6], fov: 46 }; }, end(_, st) { if (st.b) S.G.cast.busy.delete(st.b); } });

  /** The name, as it stands on the first page of the game; `shine` 0..1 is a light going over it. */
  const logo = (x, X, Y, s, k, shine) => {
    const A = 'Valley', B = 'of', C = 'Ages', big = `800 ${s.toFixed(2)}px Besley`, small = `italic 400 ${(s * 0.54).toFixed(2)}px "Old Standard TT"`; x.save(); x.globalAlpha = k; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.font = big; x.letterSpacing = `${(-0.028 * s).toFixed(2)}px`; const a = x.measureText(A).width, c = x.measureText(C).width; x.font = small; x.letterSpacing = '0px'; const b = x.measureText(B).width, g = s * 0.17, w = a + b + c + 2 * g, l = X - w / 2;
    const say = (fill, soft) => { x.shadowColor = soft; x.fillStyle = fill; x.font = big; x.letterSpacing = `${(-0.028 * s).toFixed(2)}px`; x.fillText(A, l, Y); x.fillText(C, l + a + b + 2 * g, Y); }; x.shadowBlur = s * 0.2; x.shadowOffsetY = s * 0.03; say('#f3f4ee', 'rgba(4,16,30,.8)'); say('#f3f4ee', 'rgba(4,16,30,.55)'); x.fillStyle = '#f7e09a'; x.font = small; x.letterSpacing = '0px'; x.fillText(B, l + a + g * 0.9, Y); x.shadowBlur = 0; x.shadowOffsetY = 0;
    if (shine > 0 && shine < 1) { const m = l - 200 + (w + 400) * shine, q = x.createLinearGradient(m - 130, Y - 60, m + 130, Y); q.addColorStop(0, 'rgba(255,214,120,0)'); q.addColorStop(0.5, 'rgba(255,214,120,.95)'); q.addColorStop(1, 'rgba(255,214,120,0)'); say(q, 'rgba(0,0,0,0)'); } x.restore();
  };

  window.SCENES = {
    /** A quarter of the picture is grass, and the rest of it is a fine afternoon. */
    valley: { sec: 4.8, looks: 24,
      set() { S.age(2); S.put(60, 100, 0); S.wait(3); S.hide(); },
      cam(_, t) { const k = S.smooth(-1.5, 6.4, t), x = S.lerp(-11.5, -16.5, k), z = S.lerp(17.5, 11.5, k), w = S.wob(t, 0.5); return { eye: [x + w[0], S.h(x, z) + S.lerp(0.62, 1.15, k) + w[1], z + w[2]], look: [-46, S.h(-46, -18) + S.lerp(4.6, 3.8, k), -18], fov: 36, ap: 0.035, focus: 40 }; },
      ink(_, x, t) { S.words(x, 'Pukul empat sore, tahun 1899.', 'Four in the afternoon, 1899.', S.stay(t, 1.3, 4.7, 0.7, 0.35), { y: 800, size: 68, drift: t / 5 }); }, post: (_, t) => ({ black: 0.5 * (1 - S.smooth(0, 1.3, t)) }) }, // not from quite black: the first picture is the one that gets shown when somebody passes the film on
    /** It is too hot. It is always too hot. */
    tea: { sec: 4.8, looks: 24,
      set(_, st) { S.age(2); Object.assign(st, atTable()); S.sun(st.yaw + 1.25, 0.62); st.add = S.G.fx.add; S.G.fx.add = (o) => st.add.call(S.G.fx, o.size === 0.05 && o.hex === '#ffffff' ? { ...o, a: 0.09 } : o); S.wait(2, null, () => cup(0)); },
      each(_, t, st) { cup(S.smooth(0.45, 1.15, t) * (1 - S.smooth(1.75, 1.98, t))); once(st, 'ow', t > 1.68, () => P().human.feel('surprise', 1.25)); once(st, 'idea', t > 3.05, () => P().human.feel('smug', 4)); },
      cam(_, t, st) { S.G.r.fx.fade.value = 0; const a = st.yaw + 0.66 - 0.13 * t / 4.8, d = 1.78 - 0.22 * S.smooth(-1, 5.4, t), w = S.wob(t, 0.5, 2), e = S.round(st.x, st.y, st.z, a, d, 1.2); return { eye: [e[0] + w[0], e[1] + w[1], e[2] + w[2]], look: [st.x + sin(st.yaw) * 0.1, st.y + 1.02, st.z + cos(st.yaw) * 0.1], fov: 33, ap: 0.02, focus: d - 0.1 }; },
      ink(_, x, t) { const k = S.stay(t, 2.05, 4.7, 0.3, 0.3); S.words(x, 'Tehnya masih', '', k, { x: 130, y: 158, align: 'left', size: 72, drift: t / 5 }); S.words(x, 'terlalu panas.', 'The tea is still too hot.', k, { x: 130, y: 240, align: 'left', size: 72, drift: t / 5 }); },
      post: () => ({ con: 0.14, exp: 1.04 }), end(_, st) { S.G.fx.add = st.add; } },
    /** Everything is in order, and then it is not. */
    spool: { sec: 8.4, looks: 14,
      async set(_, st) { S.age(2); const { G } = S; for (const e of [0, 1, 3, 4]) G.dev.takeGlimpse(e); S.age(2); await new Promise((r) => setTimeout(r, 1200)); G.machine.setShards([0, 1, 2, 3, 4]); S.put(20, 20, 0); const M = G.machine, sit = () => { P().sit({ obj: M.group, pos: M.seat.clone(), yaw: 0, h: 0.44 }); P().t = 1; }; sit(); G.travel.speed = 0; S.wait(1.6); st.y = S.h(0, 0); },
      each(_, t, st) { const { G } = S; once(st, 'go', t >= 2.8, () => { G.opening.play(() => {}); G.scene.q[1].t = 9; }); if (t < 4.8) G.travel.speed = 0.2 * S.smooth(0.5, 2.6, t) + 0.8 * S.smooth(2.6, 4.9, t) ** 1.5; once(st, 'smug', t > 0.4, () => P().human.feel('smug', 3)); once(st, 'oh', t > 5, () => P().human.feel('surprise', 5)); if (t > 6.6 && G.fx.rand() < 0.09) { const q = P().human.headTop.getWorldPosition(V()); G.fx.add({ x: q.x + (G.fx.rand() - 0.5) * 0.2, y: q.y - 0.05, z: q.z + (G.fx.rand() - 0.5) * 0.2, vy: 0.45, size: 0.07, grow: 0.2, life: 1.2, a: 0.32, hex: '#8f8b90' }); } },
      cam(_, t, st) {
        S.G.r.fx.fade.value = 0; const y = st.y, f = 0.95, sh = t > 2.4 && t < 4.8 ? 0.012 * S.smooth(2.6, 4.8, t) : t >= 4.8 && t < 5.6 ? 0.09 * (1 - S.smooth(4.8, 5.6, t)) : 0, j = [sin(t * 61) * sh, sin(t * 73 + 1) * sh, sin(t * 67 + 2) * sh];
        if (t < 2.4) { const e = S.round(0, y, 0, f + 0.62 - 0.05 * t, 2.7 - 0.12 * t, 1.62), w = S.wob(t, 0.5); return { eye: [e[0] + w[0], e[1] + w[1], e[2] + w[2]], look: [sin(f) * 0.1, y + 1.42, cos(f) * 0.1], fov: 38, ap: 0.018, focus: 2.35 - 0.12 * t }; }
        if (t < 4.8) { const k = S.smooth(2.2, 4.9, t), e = S.round(0, y, 0, 0.32, S.lerp(6.6, 4.7, k), S.lerp(0.75, 1.1, k)); return { eye: [e[0] + j[0], e[1] + j[1], e[2] + j[2]], look: [j[0], y + S.lerp(1.75, 2.1, k), j[2]], fov: 46 }; }
        if (t < 6.9) { const k = S.smooth(4.6, 7.2, t); return { eye: [3.6 - 0.5 * k + j[0], y + 1.2 + j[1], 7.9 - 0.7 * k + j[2]], look: [0.2 + j[0], y + 4.5 + j[1], 0], fov: 60, roll: -0.05 + 0.06 * k }; }
        { const q = t - 6.9, e = S.round(0, y, 0, f + 0.5, 2.05 - 0.1 * q, 1.66), w = S.wob(t, 0.4); return { eye: [e[0] + w[0], e[1] + w[1], e[2] + w[2]], look: [sin(f) * 0.05, y + 1.5, cos(f) * 0.05], fov: 34, ap: 0.018, focus: 1.8 - 0.1 * q }; }
      },
      ink(_, x, t) { const k = S.stay(t, 0.35, 2.75, 0.3, 0.3); S.words(x, 'Masih sempat', '', k, { x: 84, y: 552, align: 'left', size: 52, drift: t / 5 }); S.words(x, 'jalan-jalan sebentar.', 'Just time for a quick outing.', k, { x: 84, y: 614, align: 'left', size: 52, drift: t / 5 }); S.words(x, 'Ups.', 'Oops.', S.stay(t, 7.15, 8.4, 0.08, 0.1), { x: 1330, y: 470, align: 'left', size: 92 }); },
      post: (_, t) => ({ split: t > 4.8 && t < 5.4 ? 0.012 * (1 - S.smooth(4.8, 5.4, t)) : 0 }) },
    /** The signature of the whole thing: one machine, one hill, and everything round it changes. Each age arrives on the beat. */
    ages: { sec: 10.8, looks: 6,
      set(_, st) { S.age(2); const { G } = S; G.machine.setShards([0, 1, 2, 3, 4]); G.save.shards.splice(0, 9, 0, 1, 2, 3, 4); S.act('board'); S.wait(1.4); const T = G.travel; T.speed = 0; st.k = 0; /* one day per journey, not fifteen: nothing may flash more than three times a second */ T.whirl = () => { const A = T.auto; G.world.sunSpin = A ? S.TAU * S.ease(A.t / A.T) : 0; G.world.apply(T.s); const d = Math.round(T.s); if (d !== T.lastDet) { T.lastDet = d; S.note('p', 'detent', { g: 0.75, rate: 0.86 + d * 0.055, jit: 0.01 }); } }; }, end() { delete S.G.travel.whirl; },
      each(_, t, st) { const T = S.G.travel, W = [2, 1, 0, 3, 4, 5], D = 0.96, k = Math.floor((t + D) / 1.8); if (k > st.k && k < 6) { st.k = k; T.auto = { a: W[k - 1], b: W[k], t: 0, T: D - 0.01 }; T.depart(); } once(st, 'joy', t > 0.2, () => P().human.feel('firm', 3)); },
      cam(_, t) { const a = 0.18 + 0.05 * t + 2.18 * S.ease((t - 7.75) / 1.5), y = S.h(0, 0), since = t % 1.8, kick = t > 1.7 && since < 0.9 ? Math.exp(-since * 6) : 0, d = 6.5 + 0.9 * S.ease((t - 7.75) / 1.5) - 0.05 * t, w = S.wob(t, 0.6); return { eye: [sin(a) * d + w[0], y + 1.55 - 0.45 * S.ease((t - 7.75) / 1.5) + w[1], cos(a) * d + w[2]], look: [0, y + 1.85, 0], fov: 50 + 5 * kick }; },
      ink(_, x, t) { const T = S.G.travel, s = T.s, i = Math.round(s), N = [['66.000.000 SM', '66,000,000 BC'], ['12.000 SM', '12,000 BC'], ['1899 M', 'AD 1899'], ['2140 M', 'AD 2140'], ['802.701 M', 'AD 802,701'], ['30.000.000 M', 'AD 30,000,000']], still = abs(s - i) < 0.001, [a, b] = still ? N[i] : ((v) => [year(v, 'id') + (v < 0 ? ' SM' : ' M'), v < 0 ? year(v, 'en') + ' BC' : 'AD ' + year(v, 'en')])(S.year(s)); S.words(x, a, b, S.smooth(0.15, 0.6, t) * (1 - S.smooth(10.5, 10.8, t)), { x: 110, y: 830, align: 'left', size: 92, wide: 2 }); S.words(x, 'Satu lembah.', 'One valley.', S.stay(t, 0.35, 2.6, 0.4, 0.4), { x: 110, y: 170, align: 'left', size: 66 }); S.words(x, 'Enam zaman.', 'Six ages.', S.stay(t, 8.9, 10.8, 0.4, 0.25), { x: 110, y: 170, align: 'left', size: 66 }); },
      post: (_, t) => { const since = t % 1.8; return t > 1.7 && since < 0.4 ? { white: 0.5 * Math.exp(-since * 14), split: 0.008 * Math.exp(-since * 9) } : {}; } },
    /** Past the rock with the nest on it, on somebody else's wings: once from behind, once face to face. */
    fly: { sec: 3.6, looks: 8, ink: verb('Terbang.', 'Fly.', 3.6),
      set(_, st) { S.age(0); const { G } = S, F = G.flight, f = F.list[0]; G.dev.U.uFogD.value *= 0.62; S.put(f.pos.x + cos(f.yaw) * 2, f.pos.z - sin(f.yaw) * 2, f.yaw - PI / 2); S.wait(0.3); S.act('up-wing'); S.until(() => F.riding, 4); S.wait(1); F.launch(f); S.wait(1.4); st.f = f; st.yaw = -0.74; f.pos.set(82, 35.5, -90); f.yaw = st.yaw - 0.2; f.v = 15; f.vy = 0; S.key('jump', true); S.wait(0.75, { x: 0, y: 1 }, () => { G.cam.yaw = st.yaw + PI; }); st.q = f.yaw; st.y = f.pos.y; },
      each(_, t, st) { S.G.cam.yaw = st.yaw + PI + 0.5 * S.smooth(0.7, 2.6, t); S.steer({ x: 0, y: 1 }); S.key('jump', t < 0.62); },
      cam(_, t, st, dt) {
        const p = st.f.pos; st.q += (st.f.yaw - st.q) * (1 - Math.exp(-5 * dt)); st.y += (p.y - st.y) * (1 - Math.exp(-7 * dt)); const q = st.q, y = st.y;
        if (t < 1.8) { const k = S.ease((t + 0.25) / 2.3), a = q - S.lerp(2.62, 2.95, k), d = S.lerp(6.4, 5.4, k); return { eye: [p.x + sin(a) * d, y + S.lerp(3.1, 2.2, k), p.z + cos(a) * d], look: [p.x + sin(q) * 7, y - 0.6, p.z + cos(q) * 7], fov: 60, roll: S.lerp(-0.07, 0.03, k) }; }
        const k = S.ease((t - 1.6) / 2.2), a = q - S.lerp(0.5, 1.02, k), d = S.lerp(5.4, 5.8, k); return { eye: [p.x + sin(a) * d, y + S.lerp(0.55, 1.5, k), p.z + cos(a) * d], look: [p.x + sin(q) * 1.0, y + 0.9, p.z + cos(q) * 1.0], fov: 50, roll: S.lerp(0.05, -0.04, k) };
      }, end() { S.key('jump', false); } },
    /** The lift with the best view. */
    neck: { sec: 1.8, looks: 10, ink: verb('Menumpang.', 'Hitch a lift.'),
      set(_, st) { S.age(0); const { G } = S, R = G.ride, b = G.cast.matriarch; S.G.dev.U.uFogD.value *= 0.7; const f = b.q.feet[0].p; S.put(f.x + 2.5, f.z + 1.5, 0); S.wait(0.4); S.act('up-long'); S.until(() => R.st === 'ride', 12); S.until(() => R.st === 'ride' && b.v > 2 && b.q.crown.getWorldPosition(V()).y > b.pos.y + 8, 14); S.wait(1.2); st.b = b; st.p = V(); },
      cam(_, t, st) { const p = P().pos, q = st.b.yaw, a = q + 0.75 - 0.25 * t, d = 5.6 - 0.35 * t; return { eye: [p.x + sin(a) * d, p.y + 2.2 - 0.3 * t, p.z + cos(a) * d], look: [p.x - sin(q) * 0.6, p.y + 0.15, p.z - cos(q) * 0.6], fov: 58 }; } },
    /** Four legs, and a wind of one's own. */
    horse: { sec: 1.8, looks: 6, ink: verb('Berkuda.', 'Ride.'),
      set(_, st) { const b = upon('horse', ...(st.at = [-6, 26, 2.2])); st.b = b; st.yaw = b.yaw; S.wait(1.3, { x: 0, y: 1, sprint: true }, () => { S.G.cam.yaw = st.yaw + PI; }); },
      each(_, t, st) { S.G.cam.yaw = st.yaw + PI; S.steer({ x: 0, y: 1, sprint: true }); },
      cam(_, t, st) { const p = st.b.pos, q = st.b.yaw, a = q + 1.05 + 0.18 * t, d = 4.6; return { eye: [p.x + sin(a) * d, S.h(p.x + sin(a) * d, p.z + cos(a) * d) + 0.75, p.z + cos(a) * d], look: [p.x + sin(q) * 0.5, p.y + 1.45, p.z + cos(q) * 0.5], fov: 46 }; } },
    /** Something large is in a hurry. */
    mammoth: { sec: 1.8, looks: 6, ink: verb('Menyeruduk.', 'Charge.'),
      set(_, st) { const b = upon('mammoth', -10, 6, 1.2); st.b = b; st.yaw = b.yaw; S.wait(1.5, { x: 0, y: 1, sprint: true }, () => { S.G.cam.yaw = st.yaw + PI; }); const p = b.pos; st.eye = [p.x + sin(st.yaw) * 11.6 + cos(st.yaw) * 1.9, 0, p.z + cos(st.yaw) * 11.6 - sin(st.yaw) * 1.9]; st.eye[1] = S.h(st.eye[0], st.eye[2]) + 0.5; },
      each(_, t, st) { S.G.cam.yaw = st.yaw + PI; S.steer({ x: 0, y: 1, sprint: true }); },
      cam(_, t, st) { const p = st.b.pos, e = st.eye, near = hypot(p.x - e[0], p.z - e[2]), sh = 0.035 * S.smooth(9, 2, near); return { eye: [e[0] + sin(t * 71) * sh, e[1] + sin(t * 83 + 1) * sh, e[2] + sin(t * 77 + 2) * sh], look: [p.x, p.y + 2.05, p.z], fov: 38 }; } },
    /** Up, and it takes its time about coming down. */
    stag: { sec: 1.8, looks: 6, ink: verb('Melompat.', 'Leap.'), speed: (t) => S.lerp(1, 0.42, S.smooth(0.3, 0.55, t) * (1 - S.smooth(1.45, 1.7, t))),
      set(_, st) { const b = upon('stag', 8, 24, 2.6); st.b = b; st.yaw = b.yaw; S.wait(1.6, { x: 0, y: 1, sprint: true }, () => { S.G.cam.yaw = st.yaw + PI; }); const p = b.pos, f = 9.6, r = 5.4; st.eye = [p.x + sin(st.yaw) * f - cos(st.yaw) * r, 0, p.z + cos(st.yaw) * f + sin(st.yaw) * r]; st.eye[1] = S.h(st.eye[0], st.eye[2]) + 0.42; },
      each(_, t, st) { S.G.cam.yaw = st.yaw + PI; S.steer({ x: 0, y: 1, sprint: true }); once(st, 'up', t > 0.2, () => S.tap('jump')); S.key('jump', t > 0.2 && t < 0.5); },
      cam(_, t, st) { const p = st.b.pos, e = st.eye, k = S.ease(t / 1.8); return { eye: [e[0], e[1] + 0.25 * k, e[2]], look: [p.x + sin(st.yaw) * 0.6, p.y + 1.25, p.z + cos(st.yaw) * 0.6], fov: S.lerp(47, 42, k), roll: -0.03 }; }, end() { S.key('jump', false); } },
    /** Through the hoops of 2140, with the town underneath. */
    glide: { sec: 1.8, looks: 8, ink: verb('Melayang.', 'Glide.'),
      set(_, st) { S.age(3); const { G } = S, H = G.side.hoops[3], a = H[2].c, b = H[3].c; st.a = a; st.b = b; const yaw = atan2(b.x - a.x, b.z - a.z); S.put(a.x - sin(yaw) * 7, a.z - cos(yaw) * 7, yaw, a.y + 0.7); const p = P(); p.airborne = true; p.openUmbrella(); p.pos.y = a.y + 0.7; p.spd = 6.4; S.wait(0.55, { x: 0, y: 1 }, () => { G.cam.yaw = yaw + PI; }); st.yaw = yaw; p.pos.set(a.x - sin(yaw) * 3.6, a.y - 0.55, a.z - cos(yaw) * 3.6); },
      each(_, t, st) { S.G.cam.yaw = st.yaw + PI; S.steer({ x: 0, y: 1 }); const p = P(); p.vel.y = Math.max(p.vel.y, -1.1); },
      cam(_, t, st) { const p = P().pos, q = P().yaw, k = S.ease(t / 1.9), a = q + S.lerp(0.75, 0.2, k), d = S.lerp(4.4, 3.5, k); return { eye: [p.x + sin(a) * d, p.y + S.lerp(-0.6, 0.35, k), p.z + cos(a) * d], look: [p.x, p.y + 1.35, p.z], fov: 54, roll: S.lerp(0.08, -0.03, k) }; } },
    /** Somebody lives here, and has wings. */
    dive: { sec: 1.8, looks: 8, ink: verb('Menyelam.', 'Dive.'),
      set(_, st) {
        S.age(3); const { G } = S; S.put(-30, 40, 0); S.wait(1.5); const w = S.W(), q = 0.12, X0 = -23.4, Z0 = 43; st.q = q; const p = P(), m = G.sea.who('manta').list[0]; st.m = m; Object.assign(m, { x: X0, z: Z0, y: w - 1.35, yaw: q }); st.g = [];
        const flock = (id, x, y, z) => { const l = G.sea.who(id), c = l.list.reduce((o, f) => [o[0] + f.x / l.list.length, o[1] + f.y / l.list.length, o[2] + f.z / l.list.length], [0, 0, 0]); for (const f of [...l.list, l.lead]) { f.x += x - c[0]; f.y += w + y - c[1]; f.z += z - c[2]; f.gx += x - c[0]; f.gy += w + y - c[1]; f.gz += z - c[2]; } }; flock('tang', -25.6, -2.5, 47.6); flock('parrot', -26, -3.4, 45.2); flock('butterfly', -21.6, -3.3, 48.6);
        p.pos.set(X0 + cos(q) * 1.15 + sin(q) * 0.9, w - 3.75, Z0 - sin(q) * 1.15 + cos(q) * 0.9); p.yaw = q; p.set('under'); p.spd = 2.4; p.under = 0; p.air = 0; S.wait(0.35, { x: 0, y: 1 }, () => { G.cam.yaw = q + PI; p.pos.y = w - 3.75; p.vel.y = 0; m.y = w - 1.35; m.yaw = q; }); },
      each(_, t, st) { const p = P(), w = S.W(); S.G.cam.yaw = st.q + PI; S.steer({ x: 0, y: 1 }); p.pos.y = w - 3.75 + 0.14 * t; p.vel.y = 0; st.m.y = w - 1.35 - 0.1 * t; st.m.yaw = st.q; },
      cam(_, t, st) { const p = P().pos, m = st.m, q = st.q, x = p.x * 0.55 + m.x * 0.45, z = p.z * 0.55 + m.z * 0.45, y = S.W() - 2.05, a = q + 1.12 - 0.2 * t, e = [x + sin(a) * 3.7, S.W() - 2.9, z + cos(a) * 3.7]; e[1] = max(e[1], S.h(e[0], e[2]) + 0.3); return { eye: e, look: [x, y, z], fov: 60, roll: 0.03 }; } },
    /** An umbrella is also a boat, and the sun is nearly over. */
    sail: { sec: 1.8, looks: 8, ink: verb('Berlayar.', 'Sail.'),
      set(_, st) { S.age(5); const { G } = S, s = G.dev.U.uSunDir.value; st.a = atan2(s.x, s.z); S.put(-34, 91, st.a); const p = P(); p.pos.y = S.W() - 1; p.set('swim'); S.wait(0.5); S.tap('jump'); S.wait(0.8); st.go = st.a - 1.75; S.wait(1.6, { x: 0, y: 1 }, () => { G.cam.yaw = st.go + PI; }); },
      each(_, t, st) { S.G.cam.yaw = st.go + PI; S.steer({ x: 0, y: 1 }); once(st, 'e', !st.at, () => { st.at = P().pos.clone(); }); },
      cam(_, t, st) { const p = st.at ?? P().pos, q = P().pos, a = st.a + PI, d = 7.4, k = t / 1.8; return { eye: [p.x + sin(a) * d - cos(st.a) * 0.9, S.W() + 0.5, p.z + cos(a) * d + sin(st.a) * 0.9], look: [S.lerp(p.x, q.x, 0.55), S.W() + 1.75 - 0.1 * k, S.lerp(p.z, q.z, 0.55)], fov: 40 }; } },
    /** Something for tea after all. */
    fish: { sec: 1.8, looks: 8, ink: verb('Memancing.', 'Fish.'),
      set(_, st) {
        S.age(2); const { G } = S, A = G.angler, a = (6 / 24) * S.TAU; let x, z; for (let d = 46; d > 14; d -= 0.6) { x = -30 + sin(a) * d; z = 54 + cos(a) * d; if (S.h(x, z) < S.W() + 0.2) { x = -30 + sin(a) * (d + 0.9); z = 54 + cos(a) * (d + 0.9); break; } } S.put(x, z, a + PI, G.dev.groundAt(x, z, 60, 0).y); P().set('ground'); S.wait(0.8); S.act('fish'); S.wait(0.5); A.next = 'salmon'; S.key('jump', true); S.wait(0.75); S.key('jump', false); S.until(() => A.st === 'wait', 4); S.until(() => A.bite >= 0, 25); S.key('jump', true); S.wait(0.08); S.key('jump', false); S.until(() => A.st === 'fight', 2); let t = 0;
        while (A.st === 'fight' && t < 40 && !(A.tus.won > 0.86)) { S.key('jump', A.tus.y + A.tus.v * 0.22 < 0.5); S.wait(1 / 60); t += 1 / 60; } st.yaw = a + PI; st.p = P().pos.clone(); st.A = A; },
      each(_, t, st) { const A = st.A; if (A.st === 'fight') { S.key('jump', A.tus.y + A.tus.v * 0.22 < 0.5); if (t > 0.42) A.tus.won = 1; } else S.key('jump', false); },
      cam(_, t, st) { const p = st.p, q = st.yaw, k = S.ease((t - 0.05) / 1.35), a = q - S.lerp(2.16, 2.56, k), d = S.lerp(4.3, 2.35, k), l = S.lerp(0.9, 0, k); const e = [p.x + sin(a) * d, 0, p.z + cos(a) * d]; e[1] = max(p.y + S.lerp(1.5, 1.25, k), S.h(e[0], e[2]) + 0.95); return { eye: e, look: [p.x + sin(q) * l, p.y + S.lerp(1.45, 1.32, k), p.z + cos(q) * l], fov: 52 }; }, end(_, st) { S.key('jump', false); st.A.quit(); } },
    /** What one puts in the ground in 1899 is a good deal bigger in 2140. */
    seed: { sec: 3.6, looks: 8, ink: verb('Menanam.', 'Plant.', 3.6),
      set(_, st) { const { G } = S; G.setFlag('planted', false); G.setFlag('seed', true); S.age(2); G.story.refresh(); const [x, z] = G.dev.AT.plot; st.x = x; st.z = z; st.q = 0.35; const p = P(); S.put(x - sin(st.q) * 0.62, z - cos(st.q) * 0.62, st.q); S.wait(0.6); p.carry('seed'); p.act('kneel', 2.8, () => {}, 0.6); S.wait(0.7); st.y = S.h(x, z); st.sw = G.eras[3].swing; p.human.feel('happy', 3); },
      each(_, t, st) {
        const { G } = S, W = G.world, k = clampK((t - 1.2) / 1.5), q = k < 0.36 ? S.lerp(0, 0.27, k / 0.36) : S.lerp(0.7, 1, S.smooth(0.3, 1, k)), earth = (n) => { for (let i = 0; i < n; i++) G.fx.add({ x: st.x + (G.fx.rand() - 0.5) * 0.34, y: st.y + 0.08, z: st.z + (G.fx.rand() - 0.5) * 0.34, vx: (G.fx.rand() - 0.5) * 1.2, vy: 1.1 * G.fx.rand(), vz: (G.fx.rand() - 0.5) * 1.2, g: 2.4, size: 0.07, grow: 0.22, life: 0.6, a: 0.42, hex: '#a07a55' }); };
        once(st, 'pat', t > 0.35, () => earth(9)); once(st, 'pat2', t > 0.75, () => { earth(12); P().carry(null); }); once(st, 'in', t > 1.24, () => { G.setFlag('planted', true); G.story.refresh(); }); once(st, 'gone', t > 1.36, () => S.hide());
        if (t > 1.2 && t < 2.7) { W.sunSpin = S.TAU * (k < 0.36 ? 0.5 * (k / 0.36) : S.lerp(0.5, 2, S.smooth(0.36, 1, k))); W.apply(2 + q); G.r.staticDirty = true; }
        once(st, 'there', t >= 2.7, () => { W.sunSpin = 0; G.travel.s = 3; G.setEra(3); G.s = 3; S.hide(false); for (const f of G.foes.all) f.set('gone'); P().set('ground'); st.sw.rotation.x = 0.75; S.act('swing'); P().t = 1; G.side.th = 0.75; G.side.om = 0.9; P().human.feel('joy', 5); }); if (t >= 2.7) S.steer({ x: 0, y: 1 });
      },
      cam(_, t, st) { const { x, y, z } = st, k = S.ease((t - 0.9) / 1.75), w = S.wob(t, 0.5), a = st.q + S.lerp(0.62, 0.12, k), d = S.lerp(2.35, 7.3, k), e = [x + sin(a) * d + 3.9 * k, 0, z + cos(a) * d]; e[1] = S.h(e[0], e[2]) + S.lerp(0.95, 0.8, k); return { eye: [e[0] + w[0], e[1] + w[1], e[2] + w[2]], look: [x + S.lerp(-0.05, 2.7, k), y + S.lerp(0.72, 3.3, k), z], fov: S.lerp(42, 64, k), ap: 0.016 * (1 - k), focus: d }; },
      post: (_, t) => (t >= 2.7 && t < 3 ? { white: 0.55 * Math.exp(-(t - 2.7) * 14) } : t > 1.55 && t < 2 ? { black: 0.9 * S.smooth(1.58, 1.72, t) * (1 - S.smooth(1.75, 1.95, t)) } : {}), end() { S.G.world.sunSpin = 0; } },
    /** Something large is asleep, and it would be better for everybody if it stayed that way. */
    wake: { sec: 9.6, looks: 10,
      set(_, st) { S.age(0, 'on'); for (const f of S.G.foes.all) { f.pack.beaten = true; f.set('gone'); } const g = S.G.giants.here; st.g = g; st.s = V(); g.set('sleep'); const q = g.ahead(6.2, 7.2); st.to = g.yaw - PI / 2 - 0.12; S.put(q.x, q.z, st.to); S.wait(1.2); P().human.feel('wary', 9); st.eye = V(); },
      each(_, t, st) {
        const { G } = S, g = st.g, p = P(), go = t < 1.9 || (t > 2.25 && t < 3.6); if (t < 4.45) { G.cam.yaw = st.to + PI; S.steer({ x: 0, y: go ? 0.42 : 0 }); once(st, 'crack', t > 3.6, () => { S.note('p', 'twig', { at: p.pos }); p.human.feel('surprise', 3); }); }
        once(st, 'up', t >= 4.45, () => { S.steer({ x: 0, y: 0 }); G.giants.cue = false; g.staged = false; g.seen = true; g.set('wake', g.intro()); });
      },
      cam(_, t, st, dt) {
        const g = st.g, w = S.wob(t, 0.6), at = (f, s, u) => { const q = g.ahead(f, s); return [q.x, S.h(q.x, q.z) + u, q.z]; }, plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sh = (k) => [sin(t * 71) * k, sin(t * 83 + 1) * k, sin(t * 77 + 2) * k];
        if (t < 4.8) { const k = t / 4.8; return { eye: plus(at(S.lerp(10.8, 10.2, k), S.lerp(-3.4, -4.6, k), S.lerp(0.75, 0.62, k)), w), look: at(1.6, S.lerp(0.7, -0.2, k), 1.7), fov: 46 }; }
        if (t < 6.0) { g.bone('head', st.eye, 0.42, 0.28); const e = st.eye, q = V(), k = (t - 4.8) / 1.2; g.ahead(3.0, 2.9, q); return { eye: [q.x + w[0] * 0.5, e.y + 0.32 + w[1] * 0.5, q.z + w[2] * 0.5], look: [e.x, e.y + 0.02, e.z], fov: S.lerp(17, 14, S.ease(k)), ap: 0.03 }; }
        const p = P().pos, k = S.smooth(6.0, 8.0, t); g.face(st.s);
        if (t < 8) { const a = g.yaw + 0.5, e = [p.x + sin(a) * 2.6, 0, p.z + cos(a) * 2.6]; e[1] = S.h(e[0], e[2]) + 0.42; return { eye: plus(e, sh(0.012 * k)), look: [S.lerp(p.x, st.s.x, 0.55), S.lerp(p.y + 1.6, st.s.y, S.lerp(0.35, 0.62, k)), S.lerp(p.z, st.s.z, 0.55)], fov: S.lerp(50, 62, k) }; }
        const j = t - 8, e = at(8.6 - 0.8 * j, -1.5, 0.85); return { eye: plus(e, sh(0.13 * Math.exp(-j * 1.5))), look: [st.s.x, st.s.y - 0.1, st.s.z], fov: S.lerp(48, 40, S.out(j / 0.5)), roll: 0.05 * sin(t * 41) * Math.exp(-j * 2) };
      },
      ink(_, x, t) { S.words(x, 'Tapi ada yang jangan dibangunkan.', 'But some things are best left asleep.', S.stay(t, 0.9, 4.5, 0.5, 0.35), { y: 828, size: 66 }); card(x, t - 8, 'SI GUNTUR TUA', 'Old Thunder', '#ff8a4a'); },
      post: (_, t) => (t >= 8 && t < 8.6 ? { split: 0.012 * Math.exp(-(t - 8) * 6), zoom: 1 } : {}) },
    /** Three of them, and a very good forehand; and then a lesson in manners. */
    pack: { sec: 1.6, looks: 6,
      set(_, st) { st.F = brawl(0, 0, 0.6, [[0.12, 1.75], [0.8, 2.3], [1.5, 2.9]]); S.tap('attack'); S.wait(0.02); },
      async each(_, t, st) {
        const { G } = S; once(st, 'b', t > 0.27, () => S.tap('attack')); once(st, 'c', t > 0.55, () => S.tap('attack'));
        once(st, 'wolves', t >= 0.8, () => { st.F = brawl(1, 0, 0.6, [[0.1, 2.2], [-0.8, 3.0], [0.9, 3.2]]); S.key('guard', true); S.wait(0.2); });
        once(st, 'clang', t > 0.98, () => { P().yaw = 0.6; G.foes.fair = true; S.safe(false); G.brolly.meet({ foe: st.F[0], x: st.F[0].pos.x, z: st.F[0].pos.z, hurt: 1, push: 3 }); S.safe(); S.key('guard', false); }); once(st, 'riposte', t > 1.16, () => S.tap('attack'));
      },
      cam(_, t) { const p = P().pos, second = t >= 0.8, u = second ? t - 0.8 : t, a = second ? 0.6 + 0.9 - 0.5 * u : 0.6 - 1.3 + 0.4 * u, d = 4.1 - 0.7 * u, e = [p.x + sin(0.6) * 0.8 + sin(a) * d, 0, p.z + cos(0.6) * 0.8 + cos(a) * d]; e[1] = max(S.h(e[0], e[2]), S.W()) + 0.75; const k = S.G.brolly.stop > 0 ? 0.03 : 0; return { eye: plus(e, jolt(t, k)), look: [p.x + sin(0.6) * 0.9, p.y + 1.0, p.z + cos(0.6) * 0.9], fov: 50, roll: second ? 0.04 : -0.05 }; }, end() { S.key('guard', false); } },
    /** Round, and then up. */
    tin: { sec: 1.6, looks: 6,
      set(_, st) { st.F = brawl(3, 0, 0.6, [[0.1, 1.7], [1.7, 1.9], [-1.6, 1.9], [3.0, 2.0]]); swing('whirl'); S.wait(0.02); },
      each(_, t, st) { once(st, 'home', t >= 0.8, () => { st.F = brawl(2, 0, 0.6, [[0.08, 1.7], [-0.7, 2.1], [0.75, 2.2]]); swing('pop'); S.wait(0.06); }); },
      cam(_, t) { const p = P().pos, second = t >= 0.8, u = second ? t - 0.8 : t, a = second ? 0.6 + 1.2 - 0.3 * u : 0.6 + 0.5 + 1.1 * u, d = second ? 3.7 : 4.6 - 0.5 * u, f = second ? 0.9 : 0.2, e = [p.x + sin(0.6) * f + sin(a) * d, 0, p.z + cos(0.6) * f + cos(a) * d]; e[1] = max(S.h(e[0], e[2]), S.W()) + (second ? 1.15 : 1.5); return { eye: e, look: [p.x + sin(0.6) * f, p.y + (second ? 1.45 : 0.85), p.z + cos(0.6) * f], fov: 54, roll: second ? -0.05 : 0.05 }; } },
    /** It has brought the weather along. */
    storm: { sec: 1.6, looks: 6,
      set(_, st) { const g = (st.g = S.giant(0, { far: 5.5, side: -0.6 })); st.f = V(); S.trick(g, 'storm'); S.wait(1.3 + 0.836 - 0.42); st.go = g.yaw + 0.1; S.wait(0.3, { x: 0, y: 1, sprint: true }, () => { S.G.cam.yaw = st.go + PI; }); },
      each(_, t, st) { const { G } = S, p = P().pos; G.cam.yaw = st.go + PI; S.steer({ x: 0, y: 1, sprint: true }); [0.02, 0.4, 0.8, 1.2].forEach((b, i) => once(st, 'b' + i, t >= b, () => { const a = st.go + [2.5, -2.45, 2.75, -2.6][i], d = [2.6, 2.9, 3.4, 2.5][i]; G.giants.strike(p.x + sin(a) * d, p.z + cos(a) * d); })); st.g.vx = sin(st.go) * 5.6; st.g.vz = cos(st.go) * 5.6; },
      cam(_, t, st) { const p = P().pos, q = st.go, a = q + 0.28 - 0.12 * t, d = 3.5 - 0.3 * t, e = [p.x + sin(a) * d, 0, p.z + cos(a) * d], since = t % 0.4; e[1] = S.h(e[0], e[2]) + 0.5; st.g.face(st.f); return { eye: plus(e, jolt(t, 0.05 * Math.exp(-since * 9))), look: [S.lerp(p.x, st.f.x, 0.16), p.y + 1.75, S.lerp(p.z, st.f.z, 0.16)], fov: 62, roll: -0.04 }; },
      /* not at the start: the roar has only just gone out, and the sky is about to come down anyway */ post: (_, t) => ({ white: t < 0.8 ? 0 : 0.34 * Math.exp(-(t - 0.8) * 16), flash: [0.86, 0.95, 1] }) },
    /** A parasol is good for more than sun. */
    frost: { sec: 1.6, looks: 6,
      set(_, st) { const g = (st.g = S.giant(1, { far: 7.6 })); st.f = V(); S.trick(g, 'breath'); const T = S.G.giants, spike = (st.spike = T.spike); T.spike = (x, z, ...o) => { const p = P().pos, q = atan2(p.x - g.pos.x, p.z - g.pos.z) + 0.5, f = (x - p.x) * sin(q) + (z - p.z) * cos(q), w = (x - p.x) * cos(q) - (z - p.z) * sin(q); if (f > -0.6 && abs(w) < 1.6) return; spike.call(T, x, z, ...o); }; S.key('guard', true); S.wait(1.056 + 0.12); },
      each() { S.key('guard', true); },
      cam(_, t, st) { const p = P().pos, g = st.g, q = atan2(p.x - g.pos.x, p.z - g.pos.z), a = q + 0.62 - 0.22 * t, d = 3.3 + 0.2 * t, e = [p.x + sin(a) * d, 0, p.z + cos(a) * d]; e[1] = max(S.h(e[0], e[2]), S.W()) + 0.65; g.face(st.f); return { eye: plus(e, jolt(t, 0.012)), look: [S.lerp(p.x, st.f.x, 0.4), S.lerp(p.y + 1.1, st.f.y, 0.4), S.lerp(p.z, st.f.z, 0.4)], fov: 56, roll: 0.03 }; },
      ink(_, x, t) { card(x, t, 'TARING BEKU', 'Frostfang', '#bfeaff'); }, end(_, st) { S.key('guard', false); S.G.giants.spike = st.spike; } },
    /** Built for one parade, and still waiting for it. */
    blaze: { sec: 1.6, looks: 6,
      set(_, st) { const g = (st.g = S.giant(2, { far: 9 })); st.f = V(); S.trick(g, 'fire'); S.wait(1.1 + 0.05); },
      each(_, t, st) { const p = P(); once(st, 'up', t > 0.06, () => { S.tap('jump'); }); once(st, 'high', t > 0.12, () => { p.vel.y = 8.4; }); once(st, 'open', t > 0.36, () => p.openUmbrella()); S.key('jump', t > 0.06); },
      cam(_, t, st) { const p = P().pos, g = st.g, q = atan2(p.x - g.pos.x, p.z - g.pos.z), a = q + 1.32 - 0.3 * t, d = 6.6, e = [p.x + sin(a) * d, 0, p.z + cos(a) * d]; e[1] = S.h(e[0], e[2]) + 0.7; g.face(st.f); return { eye: plus(e, jolt(t, 0.02)), look: [S.lerp(p.x, st.f.x, 0.5), S.lerp(p.y + 0.8, st.f.y, 0.5), S.lerp(p.z, st.f.z, 0.5)], fov: 60, roll: -0.04 }; },
      ink(_, x, t) { card(x, t, 'NAGA YUBILEUM', 'The Jubilee Dragon', '#ffb04a'); }, end() { S.key('jump', false); } },
    /** Last on duty. */
    fist: { sec: 1.6, looks: 6,
      set(_, st) { const g = (st.g = S.giant(3, { far: 12 })); st.f = V(); S.trick(g, 'punch'); S.wait(1.01 + 0.06 - 0.35); },
      each(_, t, st) { const g = st.g, q = atan2(P().pos.x - g.pos.x, P().pos.z - g.pos.z); S.G.cam.yaw = q; S.key('guard', t > 0.3 && t < 0.6); S.steer(t > 0.34 && t < 0.9 ? { x: 1, y: 0.1 } : S.N); once(st, 'roll', t > 0.42, () => S.tap('jump')); },
      cam(_, t, st) { const p = P().pos, g = st.g, q = atan2(p.x - g.pos.x, p.z - g.pos.z), a = q + 0.5, d = 4.2, e = [p.x + sin(a) * d, 0, p.z + cos(a) * d]; e[1] = S.h(e[0], e[2]) + 0.7; g.face(st.f); return { eye: plus(e, jolt(t, 0.02)), look: [S.lerp(p.x, st.f.x, 0.4), S.lerp(p.y + 1.2, st.f.y, 0.45), S.lerp(p.z, st.f.z, 0.4)], fov: 58, roll: 0.03 }; },
      ink(_, x, t) { card(x, t, 'HALCYON', 'Last on duty', '#ff9a5a', [1190]); }, end() { S.key('guard', false); } },
    /** Brings the evening with her. */
    moth: { sec: 1.6, looks: 6,
      set(_, st) { const g = (st.g = S.giant(4, { far: 7.5 })); st.f = V(); S.trick(g, 'mandala'); S.wait(0.7 + 1.32 - 0.8); st.q = atan2(P().pos.x - g.pos.x, P().pos.z - g.pos.z); },
      each(_, t, st) { const p = P(); S.key('guard', t > 0.62); void p; },
      cam(_, t, st) { const g = st.g, y = S.h(g.pos.x, g.pos.z), a = st.q - 0.26 - 0.16 * t, d = 13.4 - 1.1 * t, e = [g.pos.x + sin(a) * d, 0, g.pos.z + cos(a) * d], b = t - 0.8; e[1] = S.h(e[0], e[2]) + 0.7; return { eye: plus(e, jolt(t, b > 0 ? 0.1 * Math.exp(-b * 6) : 0)), look: [g.pos.x, y + 4.5, g.pos.z], fov: 50 - (b > 0 ? 3 * S.out(b / 0.4) : 0), roll: 0.03 }; },
      ink(_, x, t) { card(x, t, 'PERMAISURI LENTERA', 'The Lantern Empress', '#c9b0ff', [120, 800]); }, post: (_, t) => (t >= 0.8 && t < 1.1 ? { white: 0.4 * Math.exp(-(t - 0.8) * 14), flash: [1, 0.94, 1] } : {}), end() { S.key('guard', false); } },
    /** The sea, standing up. */
    flood: { sec: 3.2, looks: 6,
      set(_, st) { const g = (st.g = S.giant(5, {})); st.f = V(); S.trick(g, 'deluge'); S.wait(1.76 - 0.9); },
      each(_, t, st) { const p = P(), g = st.g; once(st, 'q', !st.q, () => { st.q = atan2(p.pos.x - g.pos.x, p.pos.z - g.pos.z) + 0.1; }); S.G.cam.yaw = st.q + PI; S.steer(t > 1.25 ? { x: 0, y: 1, sprint: true } : S.N); once(st, 'oh', t > 1.2, () => p.human.feel('surprise', 4)); },
      cam(_, t, st, dt) { const p = P().pos, g = st.g, q = st.q ?? atan2(p.x - g.pos.x, p.z - g.pos.z), a = q + 0.3, d = S.lerp(5.6, 4.2, S.smooth(1.3, 2.4, t)), e = [p.x + sin(a) * d, 0, p.z + cos(a) * d], y = max(S.h(e[0], e[2]), S.W()) + 0.8; st.y = st.y == null ? y : st.y + (y - st.y) * (1 - Math.exp(-6 * dt)); e[1] = st.y; g.face(st.f); return { eye: plus(e, jolt(t, 0.015 + 0.03 * S.smooth(1, 2.6, t))), look: [S.lerp(p.x, st.f.x, 0.36), S.lerp(p.y + 1.6, st.f.y, 0.38), S.lerp(p.z, st.f.z, 0.36)], fov: 62 }; },
      ink(_, x, t) { card(x, t, 'PASANG TERAKHIR', 'The Last Tide', '#8fe8dc'); } },
    /** Four ages in as many seconds and a half, and somebody getting the worst of it in each. */
    rush: { sec: 1.6, looks: 6,
      set(_, st) { st.n = -1; },
      each(_, t, st) {
        const n = min(3, Math.floor(t / 0.4 + 1e-6)), p = P(); if (n === st.n) { if (n === 2 && t > 1.0) once(st, 'again', true, () => swing('round')); return; } st.n = n; st.a = 0.6;
        if (n === 0) { brawl(4, 0, 0.6, [[0.05, 3.6], [-0.6, 4.4]]); swing('dash'); S.wait(0.06); } else if (n === 1) { brawl(5, 0, 0.6, [[0.05, 1.8], [0.9, 2.6]]); swing('riposte'); S.wait(0.05); }
        else if (n === 2) { const F = brawl(1, 0, 0.6, [[0.05, 1.7], [-0.9, 2.6]]); p.airborne = true; p.set('air'); p.pos.y += 1.7; p.vel.y = 3.4; F[0].pos.y += 1.6; F[0].vy = 3; swing('air'); S.wait(0.02); }
        else { brawl(0, 0, 0.6, [[0.3, 1.6], [-1.0, 1.9], [2.4, 1.8]]); p.airborne = true; p.pos.y += 3.6; p.vel.y = 0; S.G.brolly.plunge(p); S.wait(0.2); } st.y = S.h(p.pos.x, p.pos.z);
      },
      cam(_, t, st) { const n = max(0, st.n), u = t - n * 0.4, p = P().pos, [b, d, up, l, f] = [[1.25, 4.0, 1.15, 1.05, 1.2], [-1.1, 3.6, 0.6, 1.0, 0.8], [1.2, 4.0, 1.3, 1.2, 0.8], [0.7, 4.6, 0.8, 1.2, 0]][n], a = 0.6 + b - 0.5 * u * Math.sign(b), e = [p.x + sin(0.6) * f + sin(a) * d, 0, p.z + cos(0.6) * f + cos(a) * d]; e[1] = max(S.h(e[0], e[2]), S.W()) + up; const y = max(st.y ?? p.y, S.lerp(st.y ?? p.y, p.y, 0.55)); return { eye: plus(e, jolt(t, 0.02)), look: [p.x + sin(0.6) * f, y + l, p.z + cos(0.6) * f], fov: 54, roll: [0.06, -0.06, -0.05, 0.04][n] }; } },
    /** The last word. A look, a leap, and an umbrella coming down like the lid on a teapot; the blow lands 4.8 seconds in. */
    last: { sec: 8, looks: 6, speed: (_, st) => ({ cut: 1.31 / 1.6, rise: 1.05 / 0.9, top: 1 / 1.5, dive: 0.62 / 0.8 })[st.F?.st] ?? 1,
      set(_, st) { const g = (st.g = S.giant(0, { act: 2, far: 7 })), { G } = S; st.F = G.giants.finale; g.hp = 1; g.finished(); S.wait(0.7); S.tap('attack'); S.until(() => st.F.st === 'cut', 3); S.wait(0.14); /* until the scarf is out of the lens */ },
      cam(_, t, st) {
        const s = st.F.shot, k = S.G.cam.shakeAmt * 0.03, U = S.G.dev.U; if (st.F.st === 'top') { st.was ??= { c: U.uCloud.value, z: U.uSunSize.value, g: U.uGlow.value.clone(), s: U.uSky.value.clone() }; U.uCloud.value = 0.05; U.uSunSize.value = 5.2; U.uGlow.value.set('#ffb45a'); U.uSky.value.set('#d9663a'); return { eye: s.pos.toArray(), look: s.look.toArray(), fov: 14.5 }; } if (st.was) { U.uCloud.value = st.was.c; U.uSunSize.value = st.was.z; U.uGlow.value.copy(st.was.g); U.uSky.value.copy(st.was.s); st.was = null; }
        return { eye: plus(s.pos.toArray(), jolt(t, k)), look: plus(s.look.toArray(), jolt(t + 9, k)), fov: s.fov, ...(st.F.st === 'cut' ? { ap: 0.006 } : {}) }; } },
    /** The same water, and the same sun; */
    alone: { sec: 2.4, looks: 8, set(_, st) { afloat(st, 0.2); }, each: (_, t, st) => drift(st), cam: (_, t, st) => sunset(st, t), ink(_, x, t) { S.words(x, 'Sendirian boleh.', 'Alone is fine.', S.stay(t, 0.15, 2.4, 0.3, 0.01), { x: 130, y: 210, align: 'left', size: 72 }); } },
    /** and somebody to share it with. */
    pair: { sec: 2.4, looks: 8,
      set(_, st) { afloat(st, -2.5); S.say('hello').side = 1; const q = S.learn(2.8, S.N); S.saying = null; afloat(st, 0.2); S.twin(q); S.wait(0.02); once(st, 'e', true, () => {}); },
      each(_, t, st) { drift(st); once(st, 'hai', t > 0.55, () => { S.say('hello').side = -1; }); }, cam: (_, t, st) => sunset(st, t), ink(_, x, t) { S.words(x, 'Berdua lebih asyik.', 'Two is better.', S.stay(t, 0, 2.25, 0.01, 0.2), { x: 130, y: 210, align: 'left', size: 72 }); } },
    /** No hard feelings. */
    truce: { sec: 2.4, looks: 6,
      set(_, st) {
        S.age(0); const { G } = S; (G.save.f.giants ??= {}).rex = { n: 1, t: 60 }; G.giants.muster(); const g = G.giants.here, M = G.mounts, q = g.ahead(3.6, 3.2); S.put(q.x, q.z, g.yaw - PI / 2); S.wait(1); S.act('up-rex'); if (!S.until(() => M.st === 'ride', 12)) throw Error('Old Thunder would rather not'); S.wait(0.5); st.g = g; st.yaw = 0.75; g.pos.set(-8, S.h(-8, -52), -52); g.yaw = M.yaw = st.yaw; M.dir = 1;
        const run = () => { G.cam.yaw = st.yaw + PI; }, go = { x: 0, y: 1, sprint: true }; S.wait(1.2, go, run); const seat = P().seat, at = seat.pos.clone(); at.z -= 0.62; at.y -= 0.05; const k = S.learn(2.7, go, run); g.pos.set(-8, S.h(-8, -52), -52); g.yaw = M.yaw = st.yaw; S.wait(0.6, go, run); S.twin(k, { obj: seat.obj, at, turn: 0, room: null }); S.wait(0.3, go, run); P().human.feel('joy', 9);
      },
      each(_, t, st) { S.G.cam.yaw = st.yaw + PI; S.steer({ x: 0, y: 1, sprint: true }); },
      cam(_, t, st, dt) { const p = P().pos, q = st.yaw, a = q + 1.45 - 0.14 * t, d = 5.6, y = p.y + 0.2; st.y = st.y == null ? y : st.y + (y - st.y) * (1 - Math.exp(-5 * dt)); return { eye: plus([p.x + sin(a) * d, st.y + 1.3, p.z + cos(a) * d], jolt(t, 0.01)), look: [p.x + sin(q) * 1.5, st.y + 0.25, p.z + cos(q) * 1.5], fov: 54, roll: -0.03 }; },
      ink: (_, x, t) => join(x, t) },
    /** The quickest way down, and the best company. */
    wings: { sec: 2.4, looks: 8,
      set(_, st) {
        S.age(4); const { G } = S, q = (st.q = 2.35), at = (side, back) => { const x = -44 + cos(q) * side - sin(q) * back, z = 30 - sin(q) * side - cos(q) * back; S.put(x, z, q, S.h(-44, 30) + 24); const p = P(); p.airborne = true; p.openUmbrella(); p.pos.y = S.h(-44, 30) + 24; p.spd = 6; }, go = { x: 0, y: 1 }, on = () => { G.cam.yaw = q + PI; }; at(-2.3, 0.5); S.wait(1.0, { x: 0.12, y: 1 }, on); const k = S.learn(2.8, { x: 0.1, y: 1 }, on); at(0, 0); S.wait(1.0, go, on); S.twin(k); P().human.feel('joy', 9);
      },
      each(_, t, st) { S.G.cam.yaw = st.q + PI; S.steer({ x: 0, y: 1 }); },
      cam(_, t, st) { const p = P().pos, q = st.q, a = q + 0.55 - 0.32 * t, d = 5.4 - 0.4 * t, x = p.x - cos(q) * 1.1, z = p.z + sin(q) * 1.1; return { eye: [x + sin(a) * d, p.y + 0.4 + 0.5 * t, z + cos(a) * d], look: [x, p.y + 1.25, z], fov: 54, roll: 0.05 - 0.04 * t }; },
      ink: (_, x, t) => join(x, t + 2.4) },
    ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((e) => ['age' + e, poster(e)])),
    /** All six of them at once, a strip for each, falling into place on the beat; and then there is a name for it. */
    title: { sec: 12, plates: [0, 1, 2, 3, 4, 5].map((e) => 'age' + e),
      mix(_, L, t) { const moving = ARRIVES.some((a) => t > a - 0.3 && t < a + 0.1), n = moving ? 8 : 1; for (let j = 0; j < n; j++) { const u = t + (j / n) * (0.5 / 60); L.strips(ARRIVES.map((a, e) => (e === 2 ? 1 : 1 - (1 - clampK((u - a + 0.24) / 0.24)) ** 2.4)), 1 / n); } },
      post(_, t) { const hit = ARRIVES.reduce((m, a) => (a && t >= a ? max(m, Math.exp(-(t - a) * 15)) : m), 0), b = t - 7.2, k = S.smooth(7.2, 7.75, t); return { sy: 0.0045 * hit * cos(t * 90), exp: S.lerp(1, 0.72, k), sat: S.lerp(1.08, 1.02, k), vig: S.lerp(0.42, 0.55, k), white: b >= 0 ? 0.75 * Math.exp(-b * 9) : 0, black: S.smooth(11.35, 11.95, t) }; },
      ink(_, x, t) {
        const b = t - 7.2, go = 1 - S.smooth(11.45, 11.95, t); if (b < 0) return; { const g = x.createLinearGradient(0, 700, 0, 960), k = S.smooth(1.7, 2.3, b) * go; g.addColorStop(0, 'rgba(6,20,34,0)'); g.addColorStop(1, `rgba(6,20,34,${0.72 * k})`); x.fillStyle = g; x.fillRect(0, 700, 1920, 260); }
        logo(x, 960, 262, 196 * (1 + 0.16 * (1 - S.out(b / 0.34)) + 0.006 * b), clampK(b / 0.07) * go, (b - 0.75) / 0.9);
        S.words(x, 'Satu lembah, enam zaman, dan sepoci teh.', 'One valley, six ages, and a pot of tea.', S.smooth(1.1, 1.6, b) * go, { x: 960, y: 352, size: 47, wide: 1.5 });
        S.words(x, 'ucup-baba.github.io/valley-of-ages', '', S.smooth(2.35, 2.75, b) * go, { x: 960, y: 838, size: 58, wide: 1, hex: '#f7e09a' }); S.words(x, 'Gratis, langsung di browser. Bisa di laptop, bisa di HP.', 'Free, right in your browser. On a laptop or on a phone.', S.smooth(2.6, 3.0, b) * go, { x: 960, y: 888, size: 33, wide: 0.6 });
      } },
    /** Ten minutes later, or sixty-six million years, depending on who is asking. And somebody has come along. */
    home: { sec: 7.6, looks: 24,
      set(_, st) {
        const { G } = S, L = G.giants.list, g = (st.g = L.find((q) => q.id === 'rex')), w = (st.w = L.find((q) => q.era === 2)); (G.save.f.giants ??= {}).rex = { n: 1, t: 60 }; g.era = 2; w.era = 0; g.see = () => {}; g.friend = () => g.halt(); g.veil = 0; g.u.uVeil.value.w = 0; Object.defineProperty(g.u.uNear, 'value', { get: () => 0, set() {}, configurable: true }); st.pen = g.body.root.parent; G.r.scene.add(g.body.root); S.age(2); Object.assign(st, atTable()); S.sun(st.yaw + 1.25, 0.5); st.add = G.fx.add; G.fx.add = (o) => st.add.call(G.fx, o.size === 0.05 && o.hex === '#ffffff' ? { ...o, a: 0.05 } : o); st.h = V(); this.guest(st, 0); S.wait(2, null, () => { cup(0); this.guest(st, 0); }); },
      /** `k` 0..1: how far the head has come into the picture. */
      guest(st, k) {
        const g = st.g, e = this.eye(st, 5.6), f = [st.x - e[0], st.z - e[2]], n = hypot(...f), u = [f[0] / n, f[1] / n], r = [-u[1], u[0]], q = atan2(-r[0] - 0.42 * u[0], -r[1] - 0.42 * u[1]), side = S.lerp(3.9, 1.28, k), x = e[0] + u[0] * 3.05 + r[0] * side, z = e[2] + u[1] * 3.05 + r[1] * side; g.yaw = q; g.vx = g.vz = 0; g.pose({ crouch: 1.72, np: -0.5, nc: 0.2, hp: 0.1, ny: 0, tside: 0, crest: 0.2, jaw: 0.03, lid: st.lid ?? 0 }, 9);
        g.bone('head', st.h, 0.5, 0); g.pos.x += x - st.h.x; g.pos.z += z - st.h.z; g.pos.y += S.h(st.x, st.z) + 0.98 + 0.03 * sin(S.G.time * 2.1) - st.h.y; },
      eye(st, t) { return S.round(st.x, st.y, st.z, st.yaw + 0.5 + 0.1 * t / 6, 1.62 - 0.1 * S.smooth(0, 6, t), 1.2); },
      each(_, t, st) { this.guest(st, S.ease((t - 5.05) / 0.95)); cup(S.smooth(1.4, 2.1, t) * (1 - S.smooth(3.05, 3.6, t))); once(st, 'sip', t > 2.2, () => { S.note('p', 'sip', { g: 0.9 }); P().human.feel('asleep', 1.1); }); once(st, 'just', t > 3.15, () => P().human.feel('happy', 1.6)); once(st, 'hm', t > 4.55, () => P().human.feel('curious', 0.8)); once(st, 'oh', t > 5.3, () => P().human.feel('surprise', 0.9)); once(st, 'well', t > 6.2, () => P().human.feel('smug', 4)); },
      cam(_, t, st) { S.G.r.fx.fade.value = 0; const e = this.eye(st, t), w = S.wob(t, 0.5, 5), a = st.yaw + 0.5 + 0.1 * t / 6, j = [4.5, 5.0].reduce((m, b, i) => (t > b ? m + [0.018, 0.03][i] * Math.exp(-(t - b) * 7) : m), 0); return { eye: plus([e[0] + w[0], e[1] + w[1], e[2] + w[2]], [0, sin(t * 60) * j, 0]), look: plus([st.x + sin(st.yaw) * 0.1 + cos(a) * 0.16, st.y + 1.04, st.z + cos(st.yaw) * 0.1 - sin(a) * 0.16], [0, sin(t * 60 + 1) * j, 0]), fov: 33, ap: 0.02, focus: 1.52 - 0.1 * S.smooth(0, 6, t) }; },
      ink(_, x, t) { const q = { x: 90, align: 'left', size: 62 }, o = { x: 1800, y: 800, align: 'right' }; S.words(x, 'Pukul empat', '', S.stay(t, 0.25, 1.75, 0.25, 0.25), { ...o, size: 64, y: 722, drift: t / 5 }); S.words(x, 'lewat sepuluh.', 'Ten past four.', S.stay(t, 0.25, 1.75, 0.25, 0.25), { ...o, size: 64, drift: t / 5 }); S.words(x, 'Pas.', 'Just right.', S.stay(t, 3.45, 4.85, 0.12, 0.2), { ...o, size: 92 }); const k = S.stay(t, 6.25, 7.5, 0.12, 0.01) * (t < 7.35 ? 1 : 0); S.words(x, 'Pas', '', k, { ...q, y: 150 }); S.words(x, 'untuk dua.', 'Just right for two.', k, { ...q, y: 222 }); },
      post: (_, t) => ({ con: 0.14, exp: 1.04, black: max(1 - S.smooth(0, 0.22, t), t > 7.35 ? 1 : 0) }), end(_, st) { S.G.fx.add = st.add; st.g.era = 0; st.w.era = 2; delete st.g.see; delete st.g.friend; Object.defineProperty(st.g.u.uNear, 'value', { value: 2.6, writable: true, configurable: true }); st.pen.add(st.g.body.root); S.G.giants.muster(); } },
  };
}
