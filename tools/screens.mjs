// Every screen of the game on a phone, small lettering and all: play, a caption, a card, talking, choosing, the machine, a fight, the title. Reports lettering under 10.4 px, whatever leaves the screen, and how much of the picture is covered.
// node tools/screens.mjs [w h lang]          env OUT (folder), DPR=2, DESK=1 (the same on a laptop)
import { open } from './shot.mjs'; import { execFileSync } from 'node:child_process'; import { mkdirSync } from 'node:fs';
const [w = 844, h = 390, lang = 'id'] = process.argv.slice(2), out = process.env.OUT || 'shots/', desk = !!process.env.DESK, tag = `screens_${w}x${h}_${lang}`; mkdirSync(out, { recursive: true }); const zz = (ms) => new Promise((r) => setTimeout(r, ms)), files = {}; let bad = 0;
const ORDER = ['play', 'thought', 'talk', 'ask', 'panel', 'arrive', 'shard', 'sight', 'cause', 'wax', 'note', 'title', 'credits', 'ask2'];
async function run(url, list) {
  const { browser, page, errors, ready } = await open({ w: +w, h: +h, mobile: !desk, dpr: +(process.env.DPR || 1), url: 'http://localhost:5199/' + url }); await ready(20000);
  await page.evaluate((lang, desk) => { const G = VOA; G.setSetting('lang', lang); G.setSetting('foes', 'off'); if (!desk) { G.dev.inp.device = 'touch'; document.body.classList.add('touch'); } if (location.search === '?dev') { G.mode = 'play'; G.save.started = true; G.save.visited = [0, 1, 2, 3, 4]; G.save.shards = [2, 0]; } window.zz = (ms) => new Promise((r) => setTimeout(r, ms)); }, lang, desk);
  for (const [k, f, ms = 500] of list) { const r = await page.evaluate(f).catch((e) => 'EVAL ' + e.message); if (typeof r === 'string') console.log(k, r); await zz(ms); const l = await page.evaluate((k) => { const l = [], W = innerWidth, H = innerHeight, t = document.createTreeWalker(document.getElementById('ui'), NodeFilter.SHOW_TEXT); let n, area = 0; const R = document.createRange(); while ((n = t.nextNode())) { const e = n.parentElement; if (!n.data.trim() || e.closest('.sr, svg, [hidden], .drum')) continue; let v = true, a = 1; for (let q = e; q && q.id !== 'ui'; q = q.parentElement) { const c = getComputedStyle(q); if (c.visibility === 'hidden' || c.display === 'none') v = false; a *= +c.opacity; } if (!v || a < 0.5) continue; R.selectNodeContents(n); const s = parseFloat(getComputedStyle(e).fontSize), r = R.getBoundingClientRect(); if (!r.width) continue; if (s < 10.4) l.push(`${s.toFixed(1)} px: ${n.data.slice(0, 26)}`); if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) l.push(`off the screen: ${n.data.slice(0, 26)}`); } return [...new Set(l)]; }, k); for (const x of l) { bad++; console.log('BAD ', k, x); } files[k] = `${out}${tag}_${k}.png`; await page.screenshot({ path: files[k] }); }
  console.log(url, errors.slice(0, 6).join('\n') || 'console clean'); await browser.close();
}
const talk = (id, n) => `(async () => { const G = VOA, w = G.cast.people['${id}']; if (G.talk.active) { G.talk.end(); await zz(300); } const y = w.yaw, P = G.player; P.place(w.pos.x + Math.sin(y) * 1.9, w.pos.z + Math.cos(y) * 1.9, y + Math.PI); G.cam.snap(); await zz(200); G.dev.actById('talk.${id}').run(); await zz(500); for (let k = 0; k < ${n} && !G.talk.live?.ask; k++) { G.talk.press(); G.talk.press(); await zz(120); } G.talk.press(); })()`;
await Promise.all([
  run('?dev', [
    ['play', `VOA.player.place(-8, 24, 2.4); VOA.cam.snap(); undefined`, 1500],
    ['thought', `VOA.story.think ? VOA.story.think('home') : undefined; undefined`, 1200],
    ['talk', talk('penhallow', 0), 900], ['ask', talk('penhallow', 40), 700],
    ['panel', `(async () => { if (VOA.talk.active) VOA.talk.end(); await zz(400); VOA.travel.board?.(); })()`, 2600],
  ]),
  run('?dev', [
    ['shard', `VOA.dev.cards.shardCard(['It’s still humming.', 'Masih berdengung.']); undefined`, 1500], ['sight', `(async () => { document.querySelector('.moment').replaceChildren(); const c = document.createElement('canvas'); c.width = 320; c.height = 240; c.getContext('2d').fillStyle = '#9cb'; c.getContext('2d').fillRect(0, 0, 320, 240); const s = VOA.dev.SIGHTS[1]; VOA.dev.cards.quiet(); await zz(700); VOA.dev.cards.sightCard(c, s.title, s.line); })()`, 3600],
    ['cause', `VOA.dev.cards.quiet(); VOA.dev.cards.causeCard(VOA.dev.CAUSES[0].did); undefined`, 3000], ['arrive', `VOA.dev.cards.quiet(); VOA.dev.cards.arrival(3, true); undefined`, 2600],
  ]),
  run('?dev=title', [['title', `undefined`, 2600], ['credits', `[...document.querySelectorAll('.menu .line')].find((b) => /Credits|Kredit/.test(b.textContent)).click(); undefined`, 800]]),
]);
const got = ORDER.filter((k) => files[k]).map((k) => files[k]); execFileSync('sh', ['tools/grid.sh', `${out}${tag}.png`, '3', process.env.TILE || '700', ...got]); console.log(bad ? `${bad} BAD` : 'all fits', `${out}${tag}.png`);
