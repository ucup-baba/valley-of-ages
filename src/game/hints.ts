import * as THREE from 'three';
import { emit, G, on } from '../core/g';
import { inp } from '../core/input';
import { damp } from '../core/math';
import { settings } from '../core/settings';
import type { Npc } from '../actors/npc';
import { GOALS, NUDGE, SIGHTS } from '../text/lines';
import { WHO } from '../text/who';

/** When help arrives, in seconds of getting nowhere: birds, somebody calling out, a glint, the words, the distance. */
const STEPS = [18, 50, 80, 120, 165];
export class Hints {
  /** 0 none … 5 everything. */ level = 0; t = 0; private key = ''; private best = 1e9; private called = 0; private acc = 0; private chime = 0;
  constructor() { for (const e of ['shard', 'found', 'cause', 'arrive', 'thawed', 'hearth', 'talkend', 'ignite']) on(e, () => this.ease()); }
  /** Progress: help steps back again. */
  ease() { this.t = 0; this.best = 1e9; this.called = 0; }
  update(dt: number) {
    const mode = settings.hints, g = G.story?.goal, P = G.player, hud = G.hud, play = G.mode === 'play' && !G.talk.active; if (!g || !hud) return; if (g.key !== this.key) { this.key = g.key; this.ease(); }
    const F = G.cast.flocks[G.era]; if (mode === 'never') { this.level = 0; if (F) F.goal = null; hud.pin = hud.guideOn = false; return; }
    if (play && !G.travel.moving) {
      const d = g.pos ? Math.hypot(g.pos.x - P.pos.x, g.pos.z - P.pos.z) : 0, busy = P.state === 'sit' || P.state === 'ride' || P.state === 'zip' || P.hand.kind === 'carrot' || G.cast.calf && G.save.f.calf === 'follow' && G.era === 1 || G.hud.talT > 0 || !!G.foes?.busy || !!G.brolly?.out, still = Math.hypot(inp.x, inp.y) < 0.1;
      if (d < this.best - 2.5) { this.best = d; this.t = Math.max(0, this.t - 9); } else if (d > this.best + 25) this.best = d + 25; const near = d < 6; if (!busy) this.t += dt * (near ? 0.5 : still ? 0.55 : 1); }
    let l = 0; for (const s of STEPS) if (this.t > s) l++; if (mode === 'always') l = 5; this.level = l; hud.pin = l >= 4; hud.guideOn = l >= 5;
    if (F) { const free = l >= 1 && g.pos && g.key !== 'free'; F.goal = free ? g.pos : null; }
    if (l >= 2 && play && this.called === 0) { this.called = 1; this.callOut(g.key); } if (l >= 4 && play && this.called === 1 && mode !== 'always') { this.called = 2; G.hud.say(GOALS[g.key].hint); }
    if (l >= 3 && g.pos && play) { const p = g.pos, d = p.distanceTo(P.pos), fx = G.fx; this.acc += dt * 7; while (this.acc > 1) { this.acc--; const a = fx.rand() * 6.283, r = 0.35 + fx.rand() * 0.5; fx.add({ x: p.x + Math.cos(a) * r, y: p.y + 0.2 + fx.rand() * 1.1, z: p.z + Math.sin(a) * r, vy: 0.5, size: d > 40 ? 0.16 : 0.055, life: 1.2, kind: 2, hex: '#ffe9a0', a: 1 }); } if (d > 25 && fx.rand() < dt * 3) fx.add({ x: p.x, y: p.y + 1.4, z: p.z, size: Math.min(3, d / 26), life: 0.8, kind: 2, hex: '#ffd977', a: 0.4 }); this.chime -= dt; if (this.chime < 0 && d > 8) { this.chime = 9; emit('glint', p); } }
    void damp; void THREE; void SIGHTS;
  }
  /** Whoever is nearest calls across; if nobody is, Merryn remembers. */
  private callOut(key: string) {
    const l = NUDGE[key]; const p = G.player.pos; let who: Npc = null, t = null; if (l) for (const [id, text] of l) { const n = G.cast.people[id] as Npc; if (n.era !== G.era) continue; const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z); if (d < 48 && (!who || d < Math.hypot(who.pos.x - p.x, who.pos.z - p.z))) { who = n; t = text; } }
    if (who) { G.hud.say(t, { who: WHO[who.id].name, sec: 5.5 }); who.nudge(1); emit('callout', who.id, t, who.pos); } else { this.called = 2; G.hud.say(GOALS[key].hint); }
  }
}
