// Helpers for playing the game without hands. import { boot } from './story.mjs'
import { open } from './shot.mjs';
export async function boot(o = {}) {
  const b = await open(o); await b.ready();
  await b.page.evaluate(() => {
    const V = VOA; window.K = { // go somewhere, press the button, hear people out
      era(i) { V.world.setEra(i); V.enterEra(i); if (!V.save.visited.includes(i)) V.save.visited.push(i); V.save.era = i; V.cast.settle(true); }, go(x, z, yaw = 0, y) { V.player.place(x, z, yaw, y); V.cam.snap(); V.sim(0.4); },
      act() { const a = V.dev.current(); V.dev.inp.tap('act'); V.sim(0.06); return a?.id ?? null; }, wait(s) { V.sim(s); }, /** Presses on until the end, taking choice n (or the last). */
      talk(ch = [], max = 80) { const out = []; let n = 0; while (V.talk.active && n++ < max) { const l = V.talk.live; if (l.ask) { const i = ch.length ? ch.shift() : l.ask.opts.length - 1; out.push('> ' + l.ask.opts[i][0]); V.talk.pick(i); } else { if (l.line && out[out.length - 1] !== l.line.t[0]) out.push(l.line.who + ': ' + l.line.t[0]); V.sim(0.3); V.talk.press(); V.talk.press(); } V.sim(0.05); } return out; },
      st() { const p = V.player; return { era: V.era, p: p.pos.toArray().map((v) => +v.toFixed(1)), s: p.state, act: V.dev.current()?.id, goal: V.story.goal?.key, sh: V.save.shards.join(''), f: V.save.f, mode: V.mode }; }
    };
  });
  return b;
}
