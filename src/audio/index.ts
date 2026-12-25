import { G, on } from '../core/g';
import { clamp, damp, smooth } from '../core/math';
import { fingers } from '../core/phone';
import { settings } from '../core/settings';
import { Ambience } from './ambience';
import { Bank } from './bank';
import { BAR, PAGES } from './clock';
import { Duel } from './giants';
import { Mix } from './mix';
import { Music } from './music';
import { OF_AGE, type Track } from './score';
import { wire } from './sfx';
import { Clockwork } from './tower';
import { Voices } from './voice';

/** Sounds wanted at once, so they are made before anyone asks. */
const FIRST = 'ui.ok ui.back ui.open ui.move ui.tick page jump land umb.open umb.close arrive depart warp air detent board spool bang glint splash jot wash swish hit smack hup oof clink block'.split(' ');
/** Everything one hears. It wakes at the first touch, because browsers will not have it otherwise. */
export class Sound {
  ctx: AudioContext = null; bank: Bank = null; mix: Mix = null; music: Music = null; private amb: Ambience = null; private voices: Voices = null; private duel: Duel = null; private clock: Clockwork = null; private open = 0; private lift = 0; private warm = 0; private fray = 0; private phono = false; private away = false; private after = 0; private cut = false; private ended: false | 'end' | 'home' = false;
  constructor() {
    const wake = () => this.wake(); for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend', 'click']) addEventListener(e, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) void this.ctx.suspend(); else void this.ctx.resume(); });
    on('phono', (b: boolean) => (this.phono = b)); on('depart', () => { this.away = true; this.after = 0; }); on('arrive', () => { this.away = false; this.after = this.ctx?.currentTime ?? 0; }); on('bang', () => (this.cut = true)); on('ending', (b: boolean, kind: 'end' | 'home') => { this.ended = b ? kind : false; if (b) this.cut = false; }); on('begin', () => (this.cut = false)); on('title', () => (this.cut = false));
  }
  private wake() {
    const ua = (navigator as any).userActivation; if (ua && !ua.hasBeenActive) return; if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as any).webkitAudioContext; if (!AC) return; try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
    const small = settings.quality === 'low' || fingers(); this.bank = new Bank(this.ctx); this.mix = new Mix(this.ctx, this.bank); this.mix.hrtf = !small; this.music = new Music(this.ctx, this.bank, this.mix.musicIn, this.mix.hallIn); this.amb = new Ambience(this.mix); if (G.talk) this.meet(); wire(this.mix, this.music); this.clock = new Clockwork(this.mix, this.music); this.duel = new Duel(this.mix, this.music, this.clock); void this.mix.rooms(small);
    for (const n of FIRST) void this.bank.load(n); for (const s of ['grass', 'dirt', 'stone', 'snow', 'sand', 'wood']) for (let v = 0; v < 6; v++) void this.bank.load('step.' + s, 0, v); void this.music.prepare('discovery'); setInterval(() => this.music.pump(), 110); void this.ctx.resume();
  }
  /** Voices need people. */
  private meet() { this.voices ??= new Voices(this.mix); }
  /** What ought to be playing. */
  private track(): Track | null {
    const m = G.mode, c = this.clock.track; if (this.ended) return this.ended === 'home' ? 'home' : 'theme'; if (m === 'title') return 'title'; if (c !== undefined) return c; if (this.away || G.travel?.moving) return null; if (m === 'cutscene') return this.cut ? null : 'title'; return OF_AGE[G.era];
  }
  /** Every frame, paused or not. */
  update(dt: number) {
    if (!this.ctx || !G.player || !G.r) return; if (!this.voices) this.meet(); const M = this.mix, mu = this.music, P = G.player, t = this.ctx.currentTime, C = G.r.camera, e = C.matrixWorld.elements; if (this.ctx.state !== 'running') return;
    this.open = damp(this.open, 1, 1.5, dt); M.fade(1, 0.5); this.duel.update(dt); this.clock.update(dt); const tr = this.track(), big = tr && G.mode === 'play' ? this.duel.cue : undefined; if (big) mu.want(big.t, big); else mu.want(tr, { out: tr === null || this.ended === 'home' ? 1.6 : 2.4, in: G.mode === 'title' ? 0.6 : this.ended === 'home' ? 0.05 : 2.6, wait: this.after && t - this.after < 1 ? 1.4 : 0.15 }); mu.pump(document.hidden ? 1.5 : 0.6);
    // the film and the band turn their pages together: whoever is a little ahead waits, and whoever presses on is followed
    const E = G.ending, at = this.ended === 'home' && !G.paused && E.at >= 0 ? mu.at('home') : null; if (at !== null) { const want = PAGES[E.at] * BAR + E.page, off = at - want; if (at > 0 && Math.abs(off) > 0.4) mu.jump(Math.max(0, want)); else E.lag = off; } else if (E) E.lag = 0;
    // she hears with her own ears, but facing the way the picture does
    const s = P.state; if (G.mode === 'title' || this.ended || G.mode === 'cutscene') M.listen(C.position, -e[8], -e[9], -e[10]); else M.listen({ x: P.pos.x, y: P.pos.y + 1.4, z: P.pos.z }, -e[8], -e[9], -e[10]);
    const talk = G.talk?.active ? 1 : 0, clear = settings.clearVoice, page = G.paused && G.mode !== 'title' ? 1 : 0, by = this.voices?.speaking && !talk ? 0.8 : 1; M.state((talk ? (clear ? 0.14 : this.phono ? 0.16 : 0.42) : 1) * by * (page ? 0.62 : 1), (talk ? (clear ? 0.35 : 0.7) : 1) * (page ? 0.4 : 1), page * 0.62, s === 'under' ? 0.75 : 0);
    // the arrangement opens out when she leaves the ground, and in the winter when there is a fire
    const fly = s === 'glide' || s === 'dive' || s === 'zip' || (s === 'ride' && (G.both?.steed.behind ? !G.both.steed.afoot || P.vel.length() > 7 : !G.mounts?.riding || G.mounts.rush > 0.45 || G.mounts.air || G.flight?.aloft)) || G.swinging || (P.col?.tag === 'basket' && P.pos.y - G.terrain.h(P.pos.x, P.pos.z) > 6); this.lift = damp(this.lift, fly ? 1 : this.ended ? 0.6 : 0, fly ? 1.6 : 0.7, dt); mu.lift = this.lift; const f = G.era === 1 ? G.fire?.nearest(P.pos) : null; this.warm = damp(this.warm, f ? Math.max(1 - smooth(6, 26, f.d), clamp((G.save.f.hearths?.length ?? 0) / 5) * 0.7, G.save.f.beacon ? 0.8 : 0) : 0, 0.8, dt); mu.warm = this.warm; const row = G.foes?.busy && !G.brolly?.out && !big ? 1 : 0; this.fray = damp(this.fray, row, row ? 4 : 0.9, dt); mu.fray = this.fray;
    if (page) return; this.amb.update(dt); M.loop('crackle', 'crackle', this.phono ? 0.7 : 0); M.sweep(dt);
  }
  get stats() { return this.ctx ? { state: this.ctx.state, ...this.mix.stats, music: this.music.stats } : null; }
}
