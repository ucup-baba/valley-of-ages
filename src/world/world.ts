import * as THREE from 'three';
import { emit, G } from '../core/g';
import { clamp, col, damp, deg, lerp, smooth } from '../core/math';
import { U } from '../render/uniforms';
import { flag } from '../core/state';
import { ERAS, type Era } from './eras';
import { EraWorld } from './eraworld';
import { buildGiants } from './era0';
import { buildWinter } from './era1';
import { buildHome } from './era2';
import { buildCity } from './era3';
import { buildGarden } from './era4';
import { buildShore } from './era5';
import { reef } from './reef';

/** Between one day and the next, for whoever has the time to look. */
const DUSK: Air = { sky: '#7566ad', fog: '#f2ad80', glow: '#ff9c5e', sun: '#ffab6b', shade: '#86669c', cloudA: '#ffb890', cloudB: '#8d5f96' }, NIGHT: Air = { sky: '#16205a', fog: '#4a5d9c', glow: '#93a8ee', sun: '#a4b8ff', shade: '#47528f', cloudA: '#8797d6', cloudB: '#28336f', waterA: '#3d528f', waterB: '#141d4c', stars: 1, sunSize: 1.7 };
const COLORS: [string, keyof Era][] = [['uSunCol', 'sun'], ['uShade', 'shade'], ['uSky', 'sky'], ['uFog', 'fog'], ['uGlow', 'glow'], ['uGrassA', 'grassA'], ['uGrassB', 'grassB'], ['uDirt', 'dirt'], ['uSand', 'sand'], ['uRock', 'rock'], ['uTip', 'tip'], ['uSpecial', 'special'], ['uCloudA', 'cloudA'], ['uCloudB', 'cloudB']];
const PATHW = [1.5, 1.6, 1.9, 2.3, 1.7, 0];
type Builder = (W: EraWorld) => Generator<void>;

/** Which parts of the world exist, given what has been done. Shared by all six ages. */
const WHEN: Record<string, () => boolean> = {
  hand: () => !!flag('hand'), beacon: () => !!flag('beacon'), unlit: () => !flag('beacon'), ice: () => !flag('melted'), melted: () => !!flag('melted') && !G.iceFalling, ash: () => !!flag('beacon'), noash: () => !flag('beacon'),
  planted: () => !!flag('planted'), unplanted: () => !flag('planted'), open: () => !!flag('buried'), closed: () => !flag('buried'), light: () => flag('lantern') === 'placed', thimble: () => flag('thimble') === 'given', lost: () => flag('thimble') == null, hole: () => !flag('buried'), recipe: () => flag('tin') === 'recipe', drawing: () => flag('tin') === 'drawing', letter: () => flag('tin') === 'letter',
};
/** Another light than an age's own: what of it is said, replaces that; `day` is how much of the sky is lit. */
export type Air = Partial<Era> & { day?: number };
/** The valley at every moment at once. `apply(s)` puts one point of time on stage; between two ages both are half there. */
export class World {
  eras: EraWorld[] = []; builders: Builder[] = [buildGiants, buildWinter, buildHome, buildCity, buildGarden, buildShore]; sunSpin = 0; /** The days go by with somebody out in them, and not in a machine with a lamp: then there is a moon as well. */ outside = false; private era = -1; moving = false;
  /** Builds all six ages a little at a time, so that the title screen can draw meanwhile. */
  *build(): Generator<number> {
    for (let i = 0; i < 6; i++) {
      const W = (this.eras[i] = new EraWorld(i, PATHW[i])); G.r.scene.add(W.group); let k = 0; Object.assign(W.when, WHEN);
      for (const part of [this.builders[i], reef]) for (const _ of part(W)) { void _; yield (i + 1 - 0.94 ** ++k) / 6; }
      W.finish(); yield (i + 1) / 6;
    }
    G.eras = this.eras; G.r.onStatic = (begin: boolean) => { for (const e of this.eras) if (e.group.visible) e.forest.cull(G.r.camera, begin, G.r.q.name === 'low' ? 0.55 : 1); };
  }
  setEra(i: number) { this.over = null; G.s = i; G.era = i; const W = this.eras[i]; G.cols = W.cols; G.lifts = W.lifts; G.iceY = ERAS[i].ice ? 0 : null; this.sunSpin = 0; this.apply(i); W.refresh(); if (this.era !== i) { this.era = i; emit('era', i); } }
  /** For as long as `f` runs, this is age `k`: its ground, its ice, its walls. For whoever has to be there before the machine is. */
  as(k: number, f: () => void) {
    const W = this.eras[k], { era, cols, lifts, iceY, dynCols } = G, w = U.uWater.value; Object.assign(G, { era: k, cols: W.cols, lifts: W.lifts, iceY: ERAS[k].ice ? 0 : null, dynCols: W.actors.flatMap((a) => a.cols ?? []) }); U.uWater.value = ERAS[k].water; try { f(); } finally { Object.assign(G, { era, cols, lifts, iceY, dynCols }); U.uWater.value = w; }
  }
  apply(s: number) {
    G.s = s; const near: number[] = []; const i = clamp(Math.floor(s), 0, 4), t = clamp(s - i), a = ERAS[i], b = ERAS[i + 1], n = (k: keyof Era) => lerp(a[k] as number, b[k] as number, t), u: any = U;
    for (const [k, h] of COLORS) u[k].value.copy(col(a[h] as string)).lerp(col(b[h] as string), t);
    const br = n('bright'); U.uSunCol.value.multiplyScalar(br); U.uShade.value.multiplyScalar(0.6 + 0.4 * br);
    const w = G.r.water.mat.uniforms; w.uWaterA.value.copy(col(a.waterA)).lerp(col(b.waterA), t); w.uWaterB.value.copy(col(a.waterB)).lerp(col(b.waterB), t);
    const S = w.uWaterA.value.clone().lerp(w.uWaterB.value, 0.55); U.uSea.value.set(S.r, S.g, S.b, U.uSea.value.w); U.uDeep.value.copy(w.uWaterB.value); U.uFogD.value = n('fogD'); U.uWater.value = n('water'); U.uIce.value = smooth(0.35, 0.9, n('ice')); U.uSnow.value = n('snow'); U.uGrassAmt.value = n('grass'); U.uCloud.value = n('cloud'); U.uStars.value = n('stars'); U.uSunSize.value = n('sunSize'); U.uRidge.value = lerp(0.3, 1, n('shoreRidge')); U.uRim.value = n('rim'); U.uWind.value.z = n('wind');
    U.uRing.value.set(clamp(1 - Math.abs(s - 3)), clamp(1 - Math.abs(s - 4))); U.uPave.value = clamp(1 - Math.abs(s - 3) * 1.4);
    U.uMaskA.value = this.eras[i].mask.tex; U.uMaskB.value = this.eras[i + 1].mask.tex; U.uMix.value = smooth(0.2, 0.8, t);
    // the sun keeps its place in each age; in between it runs round the sky
    const az = deg(n('az')), el = deg(n('el')), D = U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    if (this.sunSpin) D.applyAxisAngle(new THREE.Vector3(D.z, 0, -D.x).normalize(), -this.sunSpin);
    U.uDay.value = lerp(0.2, 1, smooth(-0.14, 0.12, D.y));
    U.uShK.value.y = 1; if (this.sunSpin && this.outside) { const h = D.y, K = smooth(0.18, -0.18, h); this.lay(DUSK, 0.8 * Math.exp(-((h / 0.24) ** 2))); this.lay(NIGHT, K); U.uDay.value = lerp(1, 0.86, K); if (h < 0) D.negate(); U.uSunCol.value.multiplyScalar(lerp(0.3, 1, smooth(0, 0.34, Math.abs(h)))); /* long shadows, going round this fast, are only a commotion */ U.uShK.value.y = smooth(0.12, 0.4, Math.abs(h)); }
    this.shade();
    this.eras.forEach((e, k) => { const g = smooth(0.56, 0.05, Math.abs(s - k)); e.grow.value = g; if (g > 0.002 && !e.group.visible && s !== k) near.push(k); e.group.visible = g > 0.002; if (g < 1 || e.group.userData.full !== (g === 1)) for (const p of e.props) p.scale.setScalar(Math.max(0.001, g) * p.userData.s); e.group.userData.full = g === 1; });
    /* places, everybody: this age is about to be seen from the machine */ for (const k of near) this.as(k, () => emit('near', k));
  }
  private over: { to: Air; k: number } | null = null;
  /** Lays another light over this one, as much of it as is asked for; none of it, once nobody insists any more. */
  tinge(to: Air | null, much: number, dt: number) {
    if (to && this.over?.to !== to) this.over = { to, k: 0 }; const o = this.over; if (!o) return; const was = o.k, goal = to ? much : 0; o.k = goal > was ? Math.min(goal, was + dt / 2.6) : Math.max(goal, was - dt / 2.2); if (o.k === was && was > 0) return; if (o.k <= 0) this.over = null; this.apply(G.s);
  }
  private shade() { const o = this.over; if (o) this.lay(o.to, smooth(0, 1, o.k)); }
  private lay(T: Air, K: number) {
    const u: any = U, w = G.r.water.mat.uniforms, n = (v: { value: number }, x?: number) => { if (x != null) v.value = lerp(v.value, x, K); };
    for (const [k, h] of COLORS) if (T[h]) u[k].value.lerp(col(T[h] as string), K); if (T.waterA) w.uWaterA.value.lerp(col(T.waterA), K); if (T.waterB) w.uWaterB.value.lerp(col(T.waterB), K);
    n(U.uFogD, T.fogD); n(U.uCloud, T.cloud); n(U.uStars, T.stars); n(U.uSunSize, T.sunSize); n(U.uSnow, T.snow); n(U.uRim, T.rim); n(U.uDay, T.day); if (T.wind != null) U.uWind.value.z = lerp(U.uWind.value.z, T.wind, K);
  }
  update(dt: number) {
    const R = G.r, moving = Math.abs(G.s - Math.round(G.s)) > 0.001 || this.sunSpin !== 0; if (this.moving && !moving) R.staticDirty = true; this.moving = moving;
    U.uShK.value.x = moving ? damp(U.uShK.value.x, 0, 7, dt) * (U.uShK.value.x < 0.02 ? 0 : 1) : Math.max(0.02, damp(U.uShK.value.x, 1, 4, dt));
    for (const e of this.eras) if (e.group.visible) { const near = e.i === G.era; for (const f of e.ticks) f(dt, near); }
    this.lamps(dt);
  }
  /** The four nearest lights reach the shader. */
  private lamps(dt: number) {
    const p = G.player.pos, list: { x: number; y: number; z: number; k: number; d: number }[] = [...(G.lights ?? []), ...(G.giants?.here?.lights ?? []), ...(G.climb?.trial.lamps ?? [])].map((l: any) => ({ ...l, d: Math.hypot(l.x - p.x, l.z - p.z) }));
    for (const e of this.eras) if (e.group.visible) for (const l of e.lamps) if (!l.on || l.on()) { const d = Math.hypot(l.x - p.x, l.z - p.z); if (d < 46) list.push({ x: l.x, y: l.y, z: l.z, k: l.k * e.grow.value * smooth(46, 34, d), d }); }
    list.sort((a, b) => a.d - b.d); U.uLamps.value.forEach((v, i) => { const l = list[i]; if (!l) v.w = 0; else v.set(l.x, l.y, l.z, l.k * (0.92 + 0.08 * Math.sin(G.time * 11 + l.x * 3) * Math.sin(G.time * 7.3 + l.z))); });
  }
  cull() { for (const e of this.eras) if (e.group.visible) e.cull(G.r.camera, G.r.q.grass); }
}
