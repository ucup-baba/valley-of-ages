// The picture that goes with the link, and the ones in the README, all taken from the game itself. node tools/cover.mjs [cover|ages|people|icon|all]
import { open } from './shot.mjs';
const what = process.argv[2] ?? 'all', want = (k) => what === 'all' || what === k, dir = decodeURIComponent(new URL('../', import.meta.url).pathname);
const { browser, page, errors, ready } = await open({ w: 1200, h: 630 }); await ready();
await page.evaluate(() => {
  const G = VOA, P = G.player, I = P.idle; G.paused = true; G.mode = 'play'; G.setSetting('foes', 'off'); G.setSetting('quality', 'high'); G.setFlag('seed', true); G.setFlag('planted', true); G.gustOn = () => 0; document.querySelector('#ui').style.display = 'none';
  /** Where to stand in each age, and which part of the view is worth a narrow strip. */
  const TRIKE = { of: 'trikes', a: 0.35, d: 8, up: 1.5, look: 3, fov: 58, x: 0.47 }, VIEWS = [{ of: 'longs', a: 0.9, d: 32, up: 2, look: 9, fov: 45 }, { of: 'mammoths', a: 0.6, d: 11.5, up: 1.7, look: 2.7, fov: 45, x: 0.5 }, { eye: [-37, 1.5, -1, -48, 5.9, -20, 50], x: 0.5 }, { eye: [-24, 1.7, 2, -46, 12.5, -18, 55], x: 0.845 }, { eye: [-36, 1.7, -2, -47.5, 8, -18.6, 47], x: 0.57 }, { eye: [-6, 1.8, 20, -30, 4.4, 60, 52], x: 0.36 }];
  const view = document.querySelector('#view'), hide = (v) => { P.human.root.visible = !v; P.umb.group.visible = !v; };
  window.age = (e, merryn = false, strip = false) => {
    G.travel.s = e; G.setEra(e); G.s = e; const q = strip && !e ? TRIKE : VIEWS[e]; I.fid.cur = null; I.fid.wait = 1e9; I.nap = 1e9; I.aim = I.turn = 0; P.place(-3, 24, 0); G.sim(0.8); const g = (x, z) => G.terrain.h(x, z); let v = q.eye && [q.eye[0], g(q.eye[0], q.eye[2]) + q.eye[1], ...q.eye.slice(2)];
    if (q.of) { const o = G.cast[q.of][0], p = o.pos, y = o.yaw + q.a, x = p.x + Math.sin(y) * q.d, z = p.z + Math.cos(y) * q.d; v = [x, g(x, z) + q.up, z, p.x, p.y + q.look, p.z, q.fov]; }
    if (merryn) { const a = Math.atan2(v[3] - v[0], v[5] - v[2]), d = 3.3, off = 0.05, x = v[0] + Math.sin(a) * d - Math.cos(a) * off, z = v[2] + Math.cos(a) * d + Math.sin(a) * off; P.place(x, z, a + Math.PI - 0.32); G.sim(0.6); I.turn = I.aim = 0; I.fid.since = 60; I.fid.play(I.list.find((h) => h.id === 'parasol')); G.sim(3.6); v[1] = g(x, z) + 1.32; v[4] = v[1] + 2.4; } else hide(true);
    G.eye = v; G.draw(); G.draw(); hide(false); return [view, q.x];
  };
});
if (want('cover')) {
  await page.evaluate(async () => {
    const W = 1200, H = 630, c = Object.assign(document.createElement('canvas'), { width: W, height: H, id: 'sheet' }), x = c.getContext('2d'), cut = [0, 180, 362, 716, 880, 1042, W], s = 23; c.style.cssText = 'position:fixed;inset:0;z-index:99';
    for (let e = 0; e < 6; e++) { const [view, at] = age(e, e === 2, true), a = cut[e], b = cut[e + 1], mid = (a + b) / 2, dx = Math.min(a - (e ? s : 0), Math.max(b + (e < 5 ? s : 0) - W, mid - at * W)); x.save(); x.beginPath(); x.moveTo(a + (e ? s : 0), 0); x.lineTo(b + (e < 5 ? s : 0), 0); x.lineTo(b - (e < 5 ? s : 0), H); x.lineTo(a - (e ? s : 0), H); x.closePath(); x.clip(); x.drawImage(view, dx, 0, W, H); x.restore(); }
    x.strokeStyle = '#f3f4ee'; x.lineWidth = 5; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(cut[i] + s, -4); x.lineTo(cut[i] - s, H + 4); x.stroke(); }
    const g = x.createLinearGradient(0, H - 200, 0, H); g.addColorStop(0, 'rgba(10,42,69,0)'); g.addColorStop(0.5, 'rgba(10,42,69,.8)'); g.addColorStop(1, 'rgba(10,42,69,.95)'); x.fillStyle = g; x.fillRect(0, H - 200, W, 200);
    await document.fonts.ready; x.textAlign = 'center'; x.fillStyle = '#f3f4ee'; x.font = '800 88px Besley'; x.fillText('Valley of Ages', W / 2, H - 60); x.fillStyle = '#f7e09a'; x.font = 'italic 400 30px "Old Standard TT"'; x.fillText('Satu lembah, enam zaman, dan sepoci teh  ·  One valley, six ages, and a pot of tea', W / 2, H - 21); document.body.append(c);
  });
  await page.screenshot({ path: dir + 'public/cover.jpg', type: 'jpeg', quality: 84 }); await page.evaluate(() => document.querySelector('#sheet').remove());
}
if (want('ages')) {
  await page.evaluate(async () => {
    const w = 600, h = 315, c = Object.assign(document.createElement('canvas'), { width: w * 3, height: h * 2, id: 'sheet' }), x = c.getContext('2d'), N = ['66.000.000 SM · Raksasa', '12.000 SM · Musim Dingin', '1899 · Rumah', '2140 · Kota', '802.701 · Taman', '30.000.000 · Pantai']; c.style.cssText = 'position:fixed;left:0;top:0;width:1200px;z-index:99'; await document.fonts.ready;
    for (let e = 0; e < 6; e++) { const [view] = age(e), l = (e % 3) * w, t = Math.floor(e / 3) * h; x.drawImage(view, l, t, w, h); x.font = '600 21px Besley'; const m = x.measureText(N[e]).width; x.fillStyle = 'rgba(10,42,69,.86)'; x.fillRect(l + 12, t + h - 46, m + 26, 34); x.fillStyle = '#f3f4ee'; x.fillText(N[e], l + 25, t + h - 22); } document.body.append(c);
  });
  await page.screenshot({ path: dir + 'docs/gambar/zaman.jpg', type: 'jpeg', quality: 82, clip: { x: 0, y: 0, width: 1200, height: 420 } }); await page.evaluate(() => document.querySelector('#sheet').remove());
}
if (want('people')) { // everybody in their own age, on the same spot
  await page.evaluate(async () => {
    const G = VOA, P = G.player, L = [['merryn', 2, 'Merryn'], ['penhallow', 2, 'Penhallow'], ['trubshaw', 2, 'Miss Trubshaw'], ['hazel', 1, 'Hazel'], ['wren', 1, 'Wren'], ['seven', 3, 'Seven'], ['jory', 3, 'Jory'], ['ila', 4, 'Ila'], ['pennalo', 4, 'sang pennalo']], w = 150, h = 400, c = Object.assign(document.createElement('canvas'), { width: w * L.length, height: h, id: 'sheet' }), x = c.getContext('2d'), view = document.querySelector('#view'); c.style.cssText = 'position:fixed;left:0;top:0;width:1200px;z-index:99'; await document.fonts.ready;
    for (const [i, [id, e, name]] of L.entries()) {
      G.travel.s = e; G.setEra(e); G.s = e; P.idle.fid.cur = null; P.idle.fid.wait = 1e9; P.idle.nap = 1e9; P.idle.aim = P.idle.turn = 0; const [X, Z] = { 1: [-3, 9], 2: [-3, 9], 3: [7, 15], 4: [9, 12] }[e], me = id === 'merryn', n = G.cast.people[id], yaw = -0.42; P.place(me ? X : 40, me ? Z : 40, me ? yaw : 0); if (n) { n.greet = 1e9; if (n.fid) n.fid.wait = 1e9; if (n.leisure) n.leisure.wait = 1e9; n.place(X, Z, yaw); n.seat = 0; if (n.human) n.human.footW = 1; n.biped?.reset(n.pos, n.yaw); } G.sim(0.9); if (n) { n.place(X, Z, yaw); n.biped?.reset(n.pos, n.yaw); (n.human ?? n.robot).feel?.('happy', 9); if (id === 'trubshaw') n.rt = 25.1; /* up from the trench */ } else P.human.feel('happy', 9); G.sim(id === 'trubshaw' ? 0.8 : 0.5);
      const y = G.terrain.h(X, Z), k = n ? (n.height ?? 1.62) / 1.62 : 1, d = 4.6 * Math.max(0.86, k); G.eye = [X, y + 1.05 * k, Z + d, X, y + 0.93 * k, Z, 28]; G.draw(); G.draw(); const s = (630 * w) / h; x.drawImage(view, 600 - s / 2, 0, s, 630, i * w, 0, w, h); if (i) { x.fillStyle = '#f3f4ee'; x.fillRect(i * w - 2, 0, 4, h); } x.fillStyle = 'rgba(10,42,69,.86)'; x.fillRect(i * w + (i ? 2 : 0), h - 34, w, 34); x.fillStyle = '#f3f4ee'; x.font = '600 17px Besley'; x.textAlign = 'center'; x.fillText(name, i * w + w / 2, h - 11); if (n) n.place(X - 30, Z + 6, 0); } document.body.append(c);
  });
  await page.screenshot({ path: dir + 'docs/gambar/tokoh.jpg', type: 'jpeg', quality: 84, clip: { x: 0, y: 0, width: 1200, height: 355 } }); await page.evaluate(() => document.querySelector('#sheet').remove());
}
if (want('icon')) { // the crystal in the wheel, filled to the edge so that a phone may cut it to any shape
  const T = Array.from({ length: 24 }, (_, i) => `<path d="M256 ${i % 2 ? 104 : 98}v${i % 2 ? 12 : 20}" transform="rotate(${i * 15} 256 256)" stroke="#f7e09a" stroke-width="${i % 2 ? 3 : 5}"/>`).join('');
  for (const n of [512, 192, 180]) { await page.setViewport({ width: n, height: n }); await page.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${n}" height="${n}" style="display:block"><defs><radialGradient id="b" cx=".4" cy=".3" r=".9"><stop stop-color="#1f6090"/><stop offset="1" stop-color="#0a2a45"/></radialGradient><linearGradient id="r" x2="1" y2="1"><stop stop-color="#f7e09a"/><stop offset=".5" stop-color="#dcae4d"/><stop offset="1" stop-color="#8f661d"/></linearGradient></defs><path d="M0 0h512v512H0z" fill="url(#b)"/><circle cx="256" cy="256" r="150" fill="none" stroke="#8f661d" stroke-width="34"/><circle cx="256" cy="256" r="152" fill="none" stroke="url(#r)" stroke-width="26"/>${T}<path d="M256 118l62 92-62 184-62-184z" fill="#58c6de"/><path d="M256 118v276l-62-184z" fill="#c9f8ff"/><path d="M256 118l24 96-24 180-26-180z" fill="#8beaf8"/><path d="M194 210l36 4 26-96z" fill="#e6fdff"/><path d="M256 118l62 92-62 184-62-184z" fill="none" stroke="#0a2a45" stroke-width="7" stroke-linejoin="round"/></svg>`); await page.screenshot({ path: `${dir}public/icon-${n}.png` }); }
}
console.log(errors.slice(0, 5).join('\n') || 'console clean'); await browser.close();
