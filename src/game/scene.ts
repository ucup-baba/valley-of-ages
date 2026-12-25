import { emit, G } from '../core/g';
import { clamp } from '../core/math';
import { on } from '../core/g';
import { tx } from '../core/i18n';
import { inp } from '../core/input';
import { h, ui } from '../ui/dom';
import { busy } from '../ui/nav';
import type { Shot } from './camera';
import { hold } from './interact';

export interface Step { /** Seconds. */ t: number; shot?: Shot; /** Seconds the camera takes to get there; 0 cuts. */ blend?: number; run?: () => void; tick?: (k: number, dt: number) => void }
/** Short scenes: a list of moments, each with a camera and something happening. Esc goes straight to the end of it, with everything done. */
export class Scene {
  private q: Step[] = []; private i = -1; private t = 0; private done: () => void = null; private back = 0.9; private was = 'play';
  private skipBtn: HTMLElement; constructor() { this.skipBtn = h('button', { class: 'skip on', click: () => this.skip() }, tx('Skip', 'Lewati'), h('kbd', { class: 'key' }, 'Esc')); this.skipBtn.hidden = true; ui().append(this.skipBtn); on('btn', (b: string) => { if (b === 'back' && this.on && !busy()) { inp.take('back'); this.skip(); } }); }
  get on() { return this.i >= 0; }
  play(q: Step[], done?: () => void, back = 0.9) { if (this.on) this.skip(); this.q = q; this.done = done; this.back = back; this.i = -1; this.was = G.mode === 'title' ? 'play' : G.mode; G.mode = 'cutscene'; G.player.frozen = true; G.player.goal = null; hold('scene', true); this.skipBtn.hidden = false; emit('scene', true); this.next(); }
  private next() { this.i++; this.t = 0; if (this.i >= this.q.length) { this.end(); return; } const s = this.q[this.i]; s.run?.(); if (s.shot) G.cam.to(s.shot, s.blend ?? 1); }
  update(dt: number) { if (!this.on) return; this.t += dt; const s = this.q[this.i]; s.tick?.(clamp(this.t / s.t), dt); if (this.t >= s.t) this.next(); }
  skip() { if (!this.on) return; const from = this.i; this.q[from].tick?.(1, 0.016); for (let k = from + 1; k < this.q.length; k++) { this.q[k].run?.(); this.q[k].tick?.(1, 0.016); } this.end(); }
  /** Broken off: whatever comes next puts everybody in their place by itself. */
  quit() { if (!this.on) return; this.i = -1; this.done = null; this.q = []; G.mode = this.was === 'cutscene' ? 'play' : this.was; hold('scene', false); this.skipBtn.hidden = true; emit('scene', false); }
  private end() { this.i = -1; const f = this.done; this.done = null; G.mode = this.was === 'cutscene' ? 'play' : this.was; G.player.frozen = false; hold('scene', false); this.skipBtn.hidden = true; if (this.back >= 0) G.cam.to(null, this.back); emit('scene', false); f?.(); }
}
