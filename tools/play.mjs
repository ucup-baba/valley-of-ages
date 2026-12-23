// Plays the whole game from the title page to the last line. node tools/play.mjs <name> [name…]   (LOGS=1 prints the diary)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { open } from './shot.mjs';
const here = fileURLToPath(new URL('.', import.meta.url)), bot = readFileSync(here + 'fighter.js', 'utf8') + '\n' + readFileSync(here + 'bot.js', 'utf8'), zz = (s) => new Promise((r) => setTimeout(r, s * 1000)), OUT = process.env.OUT ?? here + '../shots/';
/** Order of ages, choices and habits. Answers are chosen by the words in them. */
export const RUNS = {
  straight: { order: [], fight: 1, tin: 'recipe', say: 'first', extra: [], lang: 'en' },
  wander: { order: [4, 3, 1, 0], fight: 0, tin: 'drawing', say: 'first', extra: ['people', 'thimble', 'hand', 'letter', 'cup'], lantern: 4, lang: 'id', reload: 3, steam: true },
  backwards: { order: [3, 4, 2, 0, 2, 4, 3, 1], fight: 2, tin: 'letter', say: 'last', extra: ['people', 'wax1', 'hand', 'cup'], lantern: 5, lang: 'en', reload: 2, both: true, dom: true },
  winter: { order: [1, 0, 3, 2, 3, 4], tin: 'recipe', say: 'any', extra: ['thimble', 'people'], lang: 'id', w: 844, h: 390, mobile: true, lever: true, fight: 1 },
};
export async function play(name, R = RUNS[name]) {
  const { browser, page, errors, ready } = await open({ w: R.w ?? 960, h: R.h ?? 540, mobile: !!R.mobile, url: `http://localhost:5199/?dev=title${R.q ?? ''}` }), ev = (f, ...a) => page.evaluate(f, ...a), log = [], t0 = Date.now();
  const load = async () => { await ready(40000); await page.evaluate(bot); await ev((R) => { const B = window.B; Object.assign(B.opts, { order: R.order, extra: R.extra, lantern: R.lantern, steam: R.steam, lever: R.lever, dom: R.dom, read: R.read, fight: R.fight ?? 1 }); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; B.opts.pick = (o) => { const tin = { recipe: /recipe/i, drawing: /drawing/i, letter: /letter I never/i }[R.tin], i = o.findIndex((s) => tin.test(s) || /^Sit down to tea/.test(s) || /goes on your finger/.test(s)); if (i >= 0) return i; return R.say === 'first' ? 0 : R.say === 'last' ? Math.max(0, o.length - (rnd() < 0.5 ? 1 : 2)) : Math.floor(rnd() * o.length); }; }, R); };
  await load(); await ev((R) => { VOA.setSetting('lang', R.lang); if (R.both) VOA.setSetting('both', true); }, R); await zz(1.2); await ev(() => [...document.querySelectorAll('.title button')].find((b) => /^(Begin|Mulai)/.test(b.textContent.trim())).click());
  let r = ''; const cut = []; for (let k = 1; k <= (R.reload ?? 0); k++) cut.push(k * (R.gap ?? 330));
  await ev(async () => { await B.until(() => VOA.mode === 'play', 30); await B.wait(2); B.say('begun'); });
  for (;;) {
    const stop = cut.shift(); r = await ev(async (stop, R) => { if (stop) { const s = stop * 30; B.opts.until = () => B.n > s; } else B.opts.until = null; try { return await B.play(R.max); } catch (e) { return 'THROWN ' + e.stack; } }, stop, R);
    if (r !== 'until') break; const a = await ev(() => { dispatchEvent(new Event('pagehide')); return { log: B.log, n: B.n, order: B.opts.order, st: B.state(), p: VOA.player.pos.toArray(), wedged: B.wedged, lost: B.lost, fights: B.fights }; }); log.push(...a.log); await page.reload({ waitUntil: 'domcontentloaded' }); R.order = a.order; await load(); await zz(0.8);
    const b = await ev((a) => { B.n = a.n; B.wedged = a.wedged; B.lost = a.lost; B.fights = a.fights; const b = [...document.querySelectorAll('.title button')].find((x) => /^(Continue|Lanjutkan)/.test(x.textContent.trim())); b?.click(); return !!b; }, a); if (!b) { r = 'NO CONTINUE BUTTON'; break; }
    const c = await ev(async () => { await B.until(() => VOA.mode === 'play', 10); await B.wait(1); return { st: B.state(), p: VOA.player.pos.toArray() }; }); const same = JSON.stringify([a.st.f, a.st.shards, a.st.causes, a.st.finds, a.st.era]) === JSON.stringify([c.st.f, c.st.shards, c.st.causes, c.st.finds, c.st.era]); log.push(`        — reloaded: ${same ? 'everything as it was' : 'DIFFERENT ' + JSON.stringify([a.st, c.st])}, ${Math.hypot(a.p[0] - c.p[0], a.p[2] - c.p[2]).toFixed(1)} m away`);
  }
  const st = await ev(() => ({ log: B.log, st: B.state(), wedged: B.wedged, lost: B.lost, fights: B.fights })); log.push(...st.log); let end = null;
  if (r === 'ending') { // the last chapter, at the speed of somebody who has read it before
    end = await ev(async () => { const E = VOA.ending, out = []; let last = -1; for (let i = 0; i < 9000 && !E.stats; i++) { if (E.i !== last && E.q?.[E.i]) { last = E.i; out.push(E.q[E.i].t[0]); } if (i % 60 === 59) VOA.dev.inp.tap('act'); await B.step(); } return { out, stats: E.stats, ended: VOA.save.f.ended }; }); await ev(() => { VOA.paused = false; }); await zz(1.2); await page.screenshot({ path: `${OUT}play-${name}.png` });
  } else await page.screenshot({ path: `${OUT}play-${name}.png` });
  return { name, r, log, st: st.st, wedged: st.wedged, lost: st.lost, fights: st.fights, end, errors, page, browser, ev, sec: Math.round((Date.now() - t0) / 1000) };
}
if (process.argv[1].endsWith('play.mjs')) {
  mkdirSync(OUT, { recursive: true }); await Promise.all(process.argv.slice(2).map(async (n) => {
    const o = await play(n).catch((e) => ({ name: n, r: 'CRASH ' + e.stack, log: [], errors: [] })); const bad = o.log.filter((l) => /!!|DIFFERENT/.test(l)), txt = [`===== ${n}: ${o.r} (${o.sec} s)`, ...(process.env.LOGS ? o.log : bad), JSON.stringify(o.st), `fights ${o.fights?.length}: ${(o.fights ?? []).map((f) => f.join(' ')).join(' ; ')}`, `wedged ${o.wedged?.length}: ${(o.wedged ?? []).slice(0, 12).join(' ; ')}`, `lost ${o.lost?.length}: ${(o.lost ?? []).slice(0, 8).join(' ; ')}`, ...(o.end ? [JSON.stringify(o.end.ended), ...o.end.out.map((l) => '   ' + l)] : []), o.errors.length ? 'ERRORS\n' + [...new Set(o.errors)].slice(0, 10).join('\n') : 'console clean'].join('\n'); writeFileSync(`${OUT}play-${n}.txt`, [...o.log, txt].join('\n')); console.log(txt); await o.browser?.close();
  }));
}
