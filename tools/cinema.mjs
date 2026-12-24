// The film of the game, made in the game: every picture is staged, waited for and developed, and nothing in it is drawn elsewhere.
//   node tools/cinema.mjs look <scene,…> [pictures] [columns] [from] [till]    a sheet of small pictures of a scene, to see whether it is any good
//   node tools/cinema.mjs scout <era> "x,y,z,to x,y,z,fov" …                  looks for a place to put the camera
//   node tools/cinema.mjs ask <scene> <seconds> "expression"                 what is what in there, in terms of S and st
//   node tools/cinema.mjs take <scene,…|all>                                   films scenes in full size, each into a file of its own, with a list of what there was to hear
//   node tools/cinema.mjs sound [music|noise]                                 the orchestra, and everything else there is to hear, for the whole film
//   node tools/cinema.mjs mix                                                  the two on top of each other
//   node tools/cinema.mjs cut [big|small]                                      mixes, and puts it all together: a large film, and a small one to send to people
// Everything is kept in FILM (or shots/cinema) until it is cut; the film itself goes to video/. Needs `npm run dev`, Google Chrome and ffmpeg.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { open } from './shot.mjs';

const here = (f) => new URL('./cinema/' + f, import.meta.url), read = (f) => readFileSync(here(f), 'utf8'), dir = process.env.FILM ?? 'shots/cinema/', [what, which = '', ...rest] = process.argv.slice(2), W = 1920, H = 960, FPS = 60; mkdirSync(dir, { recursive: true });
/** The game, with the camera and all the scenes in it. The dice always fall the same way, so that a scene can be taken again. */
const studio = async (w, h) => {
  const q = await open({ url: 'about:blank', w, h }); await q.page.evaluateOnNewDocument(() => { let s = 20260; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; window.reseed = (n) => { s = n; }; });
  await q.page.goto((process.env.SITE ?? 'http://localhost:5199') + '/?dev', { waitUntil: 'domcontentloaded' }); await q.ready(60000); await q.page.evaluate(() => { VOA.paused = true; VOA.setSetting('quality', 'high'); VOA.setSetting('hints', false); return document.fonts.ready.then(() => Promise.all(['800 40px Besley', 'italic 400 40px "Old Standard TT"', '600 40px Besley'].map((f) => document.fonts.load(f)))).then(() => 0); }); for (const f of ['lens.js', 'stage.js', 'scenes.js']) await q.page.evaluate(read(f)); return q;
};
/** Hands finished pictures over to the page and takes new ones from it: the plates that a picture is put together from are read off their films, one after the other. */
const desk = async (w, h, every = 1) => {
  const reels = {}; let sink = null; const reel = (id) => { const F = Math.round((JSON.parse(readFileSync(`${dir}${id}.json`, 'utf8')).from ?? 0) * FPS), p = spawn('ffmpeg', ['-loglevel', 'quiet', '-i', `${dir}${id}.mp4`, '-vf', `select='not(mod(n+${F}\\,${every}))',scale=${w}:${h}:in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgba`, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'ignore'] }), size = w * h * 4; let part = [], have = 0, over = false, want = null; const pump = () => { if (!want || (have < size && !over)) return; const r = want; want = null; if (have < size) { r(null); return; } const all = Buffer.concat(part), rest = all.subarray(size); part = [rest]; have = rest.length; if (have < size) p.stdout.resume(); r(all.subarray(0, size)); }, one = () => new Promise((r) => { want = r; pump(); });
    p.stdout.on('data', (b) => { part.push(b); have += b.length; if (have >= size) p.stdout.pause(); pump(); }); p.stdout.on('end', () => { over = true; pump(); }); return { p, at: Math.ceil(F / every) * every - every, last: null, async get(i) { while (this.at + every <= i) { const b = await one(); if (!b) break; this.last = b; this.at += every; } return this.last ?? Buffer.alloc(size); } }; };
  const head = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }, srv = createServer(async (req, res) => { if (req.method === 'OPTIONS') { res.writeHead(204, head).end(); return; } if (req.url === '/' && req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><link rel=icon href=data:,>'); return; } if (req.method === 'GET') { const [, id, i] = req.url.split('/'); reels[id] ??= reel(id); const b = await reels[id].get(+i); res.writeHead(200, head).end(b); return; } const b = []; req.on('data', (c) => b.push(c)); req.on('end', async () => { await sink(Buffer.concat(b)); res.writeHead(200, head).end('ok'); }); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); return { port: srv.address().port, to(f) { sink = f; }, rewind() { for (const k in reels) { reels[k].p.kill(); delete reels[k]; } }, close() { this.rewind(); srv.close(); srv.closeAllConnections?.(); } };
};
const list = async (q) => (which === 'all' ? await q.page.evaluate(() => Object.keys(SCENES)) : which.split(','));

if (what === 'look') {
  const [count = 12, cols = 4, from = 0, till = 0] = rest.map(Number), w = 960, h = 480, q = await studio(w, h);
  for (const id of await list(q)) {
    const D = await desk(w, h, await q.page.evaluate((id, n, a, b) => Math.max(1, Math.floor(Math.round(((b || SCENES[id]?.sec) - a) * 60) / n)), id, count, from, till)), t0 = Date.now(), r = await q.page.evaluate(async (id, count, cols, from, till, w, h, port) => {
      reseed(20260); const c = SCENES[id]; if (!c) return 'no scene ' + id; const n = Math.round(((till || c.sec) - from) * 60), every = Math.max(1, Math.floor(n / count)), tw = 640, th = 320, k = document.createElement('canvas'); k.width = tw * cols; k.height = th * Math.ceil(count / cols); const x = k.getContext('2d'), one = document.createElement('canvas'); one.width = w; one.height = h; const o = one.getContext('2d'); let m = 0;
      const out = await S.film(id, { w, h, looks: 1, every, from, till: till || undefined, plate: (p, i) => fetch(`http://127.0.0.1:${port}/${p}/${i}`).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)), sink: (px, i) => { if (m >= count) return; o.putImageData(new ImageData(new Uint8ClampedArray(px), w, h), 0, 0); const X = (m % cols) * tw, Y = Math.floor(m / cols) * th; x.drawImage(one, X, Y, tw, th); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(X, Y, 62, 20); x.fillStyle = '#fff'; x.font = '14px sans-serif'; x.fillText((i / 60).toFixed(2), X + 6, Y + 15); m++; } });
      return { pic: k.toDataURL('image/jpeg', 0.9), cams: out.cams, sounds: [...new Set(out.ears.map((e) => e[2]))].join(' ') };
    }, id, count, cols, from, till, w, h, D.port); D.close(); if (typeof r === 'string') { console.log(r); continue; } writeFileSync(`${dir}look-${id}.jpg`, Buffer.from(r.pic.split(',')[1], 'base64')); console.log(id, ((Date.now() - t0) / 1000).toFixed(1) + ' s', process.env.CAMS ? JSON.stringify(r.cams) : '', process.env.EARS ? r.sounds : '');
  }
  console.log(q.errors.slice(0, 6).join('\n') || 'console clean'); await q.browser.close();
}

if (what === 'scout') { // looking for a place to stand: scout <era> "x,y,z,to x,y,z,fov" …   (+ is above the ground, or above the water)
  const q = await studio(960, 480), r = await q.page.evaluate(async (era, views) => { S.age(era); S.put(60, 100, 0); S.wait(1); S.hide(); const cols = 2, tw = 960, th = 480, k = document.createElement('canvas'); k.width = tw * cols; k.height = th * Math.ceil(views.length / cols); const x = k.getContext('2d'), v = document.querySelector('#view'); for (const [i, s] of views.entries()) { const a = s.split(','), g = (j) => (a[j + 1][0] === '+' ? Math.max(S.h(+a[j], +a[j + 2]), S.W()) + +a[j + 1] : +a[j + 1]); VOA.eye = [+a[0], g(0), +a[2], +a[3], g(3), +a[5], +(a[6] ?? 45)]; VOA.draw(); VOA.draw(); x.drawImage(v, (i % cols) * tw, Math.floor(i / cols) * th, tw, th); x.fillStyle = '#fff'; x.font = '20px sans-serif'; x.fillText(String(i), (i % cols) * tw + 10, Math.floor(i / cols) * th + 26); } return k.toDataURL('image/jpeg', 0.88); }, +which, rest);
  writeFileSync(`${dir}scout.jpg`, Buffer.from(r.split(',')[1], 'base64')); console.log(q.errors.slice(0, 6).join('\n') || 'console clean'); await q.browser.close();
}

if (what === 'ask') { // a question about a scene, some seconds into it: ask <scene> <seconds> "an answer, in terms of S and st"
  const q = await studio(960, 480), [t, x] = rest, r = await q.page.evaluate(async (id, t, x) => { reseed(20260); const c = SCENES[id], cam = c.cam; let st0 = null, out = null; c.cam = (s, k, st, dt) => { st0 = st; return cam.call(c, s, k, st, dt); }; const end = c.end; c.end = (s, st) => { out = new Function('S', 'st', 'G', 'P', 'return (' + x + ')')(S, st, S.G, S.G.player); end?.call(c, s, st); }; await S.film(id, { w: 960, h: 480, looks: 1, every: 1e6, till: +t, sink: () => {} }); void st0; return JSON.stringify(out, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v)); }, which, t, x); console.log(r); console.log(q.errors.slice(0, 6).join('\n') || 'console clean'); await q.browser.close();
}

if (what === 'take') { // SMALL=1 makes a quick rough version, to see whether everything fits together
  const small = !!process.env.SMALL, w = small ? W / 2 : W, h = small ? H / 2 : H, q = await studio(w, h), D = await desk(w, h);
  for (const id of await list(q)) {
    const t0 = Date.now(), file = `${dir}${id}.mp4`, plate = await q.page.evaluate((id) => !!SCENES[id].plate, id), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(FPS), '-i', '-', '-vf', `scale=out_color_matrix=bt709:out_range=tv,format=${plate ? 'yuv444p' : 'yuv420p'}`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', plate ? '9' : '11', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', file], { stdio: ['pipe', 'inherit', 'inherit'] }), over = new Promise((r) => ff.on('close', r)); D.to((b) => (ff.stdin.write(b) ? 0 : new Promise((r) => ff.stdin.once('drain', r))));
    await q.page.evaluate((id, w, h, port, looks) => { window.job = null; reseed(20260); void (async () => { const o = await S.film(id, { w, h, looks, plate: (p, i) => fetch(`http://127.0.0.1:${port}/${p}/${i}`).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)), sink: async (px) => { const a = await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: px }); if (!a.ok) throw Error('nobody took the picture'); } }); return { n: o.taken, sec: o.sec, from: SCENES[id].from ?? 0, ears: o.ears, cams: o.cams }; })().then((r) => (window.job = r), (e) => (window.job = { failed: String(e?.stack ?? e) })); }, id, w, h, D.port, small ? 1 : undefined);
    let r = null; while (!r) { await new Promise((r) => setTimeout(r, 400)); r = await q.page.evaluate(() => window.job); } ff.stdin.end(); if (r.failed) { console.log(id, 'went wrong:', r.failed); process.exitCode = 1; await over; continue; } await over; D.rewind(); writeFileSync(`${dir}${id}.json`, JSON.stringify(r)); console.log(id, r.n, 'pictures in', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  }
  D.close(); console.log(q.errors.slice(0, 6).join('\n') || 'console clean'); await q.browser.close();
}

/** The order of things, and when each of them begins. */
const ORDER = 'valley tea spool ages fly neck horse mammoth stag glide dive sail fish seed wake storm pack frost blaze tin fist moth flood rush last alone pair truce wings title home'.split(' '), BLACK = 1.3;
const plan = () => { let at = 0; const src = read('scenes.js'), l = ORDER.map((id) => { const j = existsSync(`${dir}${id}.json`) ? JSON.parse(readFileSync(`${dir}${id}.json`, 'utf8')) : null, sec = +new RegExp(`\\n    ${id}: \\{ sec: ([\\d.]+)`).exec(src)[1]; if (!j) console.log('nobody has filmed', id, 'yet'); const o = { id, at: +at.toFixed(4), sec, ears: j?.ears ?? [], cams: j?.cams ?? [] }; at += sec; return o; }); return { l, sec: +(at + BLACK).toFixed(3) }; };
/** Sound as it left the desk: two channels of floating point, and a label. */
const wav = (file, pcm) => { const h = Buffer.alloc(58), n = pcm.length; h.write('RIFF', 0); h.writeUInt32LE(50 + n, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(18, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(48000 * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.writeUInt16LE(0, 36); h.write('fact', 38); h.writeUInt32LE(4, 42); h.writeUInt32LE(n / 8, 46); h.write('data', 50); h.writeUInt32LE(n, 54); writeFileSync(file, Buffer.concat([h, pcm])); };

if (what === 'sound') { // sound [music|noise]: one or the other, or both
  const { build } = await import('esbuild'), js = (await build({ entryPoints: [fileURLToPath(here('sound.ts'))], bundle: true, write: false, format: 'iife', globalName: 'Sound', define: { __DEV__: 'false' }, logLevel: 'error' })).outputFiles[0].text, D = await desk(16, 16), q = await open({ url: `http://127.0.0.1:${D.port}/`, w: 320, h: 160, args: ['--disable-gpu'] }); await q.page.evaluate(js + ';window.Sound = Sound;0');
  const film = plan(); for (const part of which ? [which] : ['music', 'noise']) {
    const t0 = Date.now(); D.to((b) => { wav(`${dir}${part}.wav`, b); }); await q.page.evaluate((part, film, port) => { window.job = null; void Sound[part](film.sec, film.l).then(async (ch) => { const o = new Float32Array(ch[0].length * 2); for (let i = 0; i < ch[0].length; i++) { o[i * 2] = ch[0][i]; o[i * 2 + 1] = ch[1][i]; } await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: o }); }).then(() => (window.job = 'ok'), (e) => (window.job = String(e?.stack ?? e))); }, part, film, D.port);
    let r = null; while (!r) { await new Promise((r) => setTimeout(r, 300)); r = await q.page.evaluate(() => window.job); } console.log(part, r === 'ok' ? 'in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s' : 'went wrong: ' + r);
  } D.close(); console.log(q.errors.slice(0, 6).join('\n') || 'console clean'); await q.browser.close();
}

/** Runs ffmpeg, and gives back whatever it had to say. */
const ff = (...a) => new Promise((ok, no) => { const p = spawn('ffmpeg', ['-y', '-hide_banner', '-nostats', ...a]), o = []; p.stderr.on('data', (b) => o.push(b)); p.on('close', (c) => { const s = Buffer.concat(o).toString(); if (c) no(Error(s.slice(-1500))); else ok(s); }); });
/** How loud something is as a whole, how far it ranges, and the highest it gets between the samples. */
const loud = async (file, f = 'anull') => { const s = (await ff('-i', file, '-af', f + ',ebur128=peak=true:framelog=quiet', '-f', 'null', '-')).split('Summary:').pop(), n = (k) => +new RegExp(k + ':\\s*(-?[\\d.]+)').exec(s)[1]; return { i: n('I'), range: n('LRA'), peak: n('Peak') }; };

if (what === 'mix' || (what === 'cut' && !process.env.MIXED)) { // mix: the orchestra and the noises on top of each other, as loud as a film should be; MUSIC and NOISE are decibels, MIXED=1 leaves it as it is
  const bed = `[0]volume=${process.env.MUSIC ?? 0}dB[a];[1]volume=${process.env.NOISE ?? 0}dB[b];[a][b]amix=inputs=2:normalize=0,highpass=f=34,treble=g=3:f=5200:w=0.6,volume=-12dB,acompressor=threshold=-15dB:ratio=1.8:attack=25:release=260:knee=6`; await ff('-i', dir + 'music.wav', '-i', dir + 'noise.wav', '-filter_complex', bed, '-c:a', 'pcm_f32le', dir + 'both.wav');
  const top = (g) => `volume=${g.toFixed(2)}dB,aresample=192000,alimiter=limit=0.84:level=disabled:attack=3:release=90,aresample=48000`; let g = -13.5 - (await loud(dir + 'both.wav')).i; for (let i = 0; i < 3; i++) g += -13.5 - (await loud(dir + 'both.wav', top(g))).i; await ff('-i', dir + 'both.wav', '-af', top(g), '-c:a', 'pcm_s24le', dir + 'film.wav'); console.log('sound', await loud(dir + 'film.wav'));
}

if (what === 'cut') { // cut [big|small]: one or the other, or both
  const { l, sec } = plan(), out = 'video/'; mkdirSync(out, { recursive: true }); writeFileSync(dir + 'list.txt', l.map((s) => `file '${s.id}.mp4'`).join('\n')); const reel = ['-f', 'concat', '-safe', '0', '-i', dir + 'list.txt', '-i', dir + 'film.wav', '-map', '0:v', '-map', '1:a'], tail = `tpad=stop_mode=add:stop_duration=${BLACK}:color=black`, hue = ',format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709', about = ['-metadata', 'title=Valley of Ages', '-metadata', 'comment=https://ucup-baba.github.io/valley-of-ages/', '-movflags', '+faststart', '-t', String(sec)];
  if (which !== 'small') await ff(...reel, '-vf', tail + hue, '-c:v', 'libx264', '-preset', 'slow', '-crf', process.env.CRF ?? '21', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '256k', ...about, out + 'valley-of-ages.mp4');
  if (which !== 'big') { const kb = Math.floor((15.6 * 8192) / sec) - 100, v = [...reel, '-vf', tail + ',fps=30,scale=1280:640:flags=lanczos,hqdn3d=1.2:1:4:4' + hue, '-c:v', 'libx264', '-preset', 'slower', '-b:v', kb + 'k', '-maxrate', kb * 2.4 + 'k', '-bufsize', kb * 4 + 'k', '-passlogfile', dir + 'pass']; await ff(...v, '-pass', '1', '-an', '-t', String(sec), '-f', 'null', '-'); await ff(...v, '-pass', '2', '-c:a', 'aac', '-b:a', '96k', ...about, out + 'valley-of-ages-kecil.mp4'); }
  console.log('cut', sec, 's');
}
