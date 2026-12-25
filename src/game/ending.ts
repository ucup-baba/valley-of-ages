import * as THREE from 'three';
import { emit, G } from '../core/g';
import { type Tx } from '../core/i18n';
import { inp } from '../core/input';
import { clamp, damp, ease, lerp } from '../core/math';
import { flag, save, setFlag, visiting, writeSave } from '../core/state';
import { settings } from '../core/settings';
import { END } from '../text/ending';
import { EndUi } from '../ui/ending';
import { CAMP } from '../world/era1';
import { houseAt, HOUSE } from '../world/era2';
import { ILA } from '../world/era4';
import { AT, type XZ } from '../world/layout';
import * as PR from '../world/props';
import { Homecoming } from './homecoming';
import { hold } from './interact';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type At = [number, number, number];
/** One view: an age, where the camera begins and ends (heights above the ground there), and what it looks at. */
export interface View {
  e: number; a: At; b: At; at: At; /** What it looks at by the end. */ to?: At; /** Or from one to another. */ fov?: number | [number, number]; /** Heights above nothing in particular: this one is up in the air. */ abs?: boolean; /** Takes this long, and not its share of the card. */ sec?: number; /** The player is in the picture. */ me?: boolean;
  run?: () => void; /** So many seconds in. */ tick?: (t: number, dt: number) => void;
}
export interface Card { t: Tx; v: View[]; sec: number; mark?: 'daisy' | 'minute' }
/** How long it takes one picture to go out before the next one comes up. */
export const DARK = 1 / 3.2;
const stone = (d: number, up: number, side = 0): [number, number, number] => { const [x, z] = AT.stone, a = PR.STONE_YAW + side; return [x + Math.sin(a) * d, up, z + Math.cos(a) * d]; };
/** What came of it all: a sentence for each choice, each spoken over the place it touched. */
export class Ending {
  on = false; /** The end of the story, or the afternoon with eleven minutes more in it. */ kind: 'end' | 'home' = 'end'; private home: Homecoming | null = null; /** The dark over the last cut has still to lift. */ private veil = false; private tv = 0; private q: Card[] = []; private i = -1; private t = 0; private vi = 0; private ui: EndUi; private cut: (() => void) | null = null; private stats = false; private pos = V(); private look = V();
  private cards(): Card[] {
    const f = (k: string) => flag(k), l: Card[] = [], add = (t: Tx, ...v: View[]) => l.push({ t, v, sec: clamp(3.6 + t[0].length * 0.045, 6, 11) }), [px, pz] = AT.plot, [fx, fz] = CAMP.fire, [wx, wz] = CAMP.wood, [ix, iz] = AT.island, hx = PR.HIGH.x, hz = PR.HIGH.z, h1 = houseAt(6, 17), h2 = houseAt(2.5, 13.5), at2 = (r: number, d: number, up: number): [number, number, number] => { const [x, z] = houseAt(r, d); return [x, up, z]; };
    add(END.open, { e: 2, a: [19, 17, 23], b: [11, 11.5, 17.5], at: [-45, 1.4, -15.5], fov: 42 });
    const tin = f('tin') ?? 'recipe'; add(END.tin[tin], { e: 3, a: [houseAt(1.9, 1.6)[0], 2.15, houseAt(1.9, 1.6)[1]], b: [houseAt(0.9, 0.5)[0], 2.0, houseAt(0.9, 0.5)[1]], at: [houseAt(0, -1.6)[0], 1.62, houseAt(0, -1.6)[1]], fov: 38 }, { e: 4, a: [ILA.x + Math.sin(ILA.yaw + 0.5) * 8.4, 2.1, ILA.z + Math.cos(ILA.yaw + 0.5) * 8.4], b: [ILA.x + Math.sin(ILA.yaw + 0.25) * 7, 1.8, ILA.z + Math.cos(ILA.yaw + 0.25) * 7], at: [ILA.x, 1.2, ILA.z], fov: 38 });
    if (f('planted')) add(END.seed, { e: 3, a: [px - 13, 2.2, pz + 14], b: [px - 11, 2.6, pz + 13], at: [px, 6, pz], fov: 46 }, { e: 4, a: [px + 29, 4, pz + 27], b: [px + 25, 6, pz + 26], at: [px, 13, pz], fov: 52 }); else add(END.noseed, { e: 4, a: [px - 9, 2, pz + 10], b: [px - 8, 1.8, pz + 8], at: [px, 0.6, pz], fov: 44 });
    if (f('beacon')) add(END.beacon, { e: 1, a: [wx + 12, 4.4, wz - 13], b: [wx + 10, 3.4, wz - 10.5], at: [wx - 1, 2.6, wz], fov: 42 }, { e: 1, a: [fx - 3.4, 1.7, fz + 4.4], b: [fx - 2.9, 1.5, fz + 3.9], at: [fx + 1.4, 0.95, fz - 1.7], fov: 40 }); else add(END.nobeacon, { e: 1, a: [wx + 9, 2.6, wz - 9.2], b: [wx + 7.4, 2.3, wz - 7.4], at: [wx - 0.6, 1.5, wz], fov: 42 });
    if (f('hand')) add(END.hand, { e: 5, a: stone(3.2, 1.7, 0.3), b: stone(2.4, 1.5, 0.1), at: stone(0.4, 1.15), fov: 38 });
    if (f('thimble')) { const y = PR.face(AT.island as XZ, AT.jetty as XZ), c: XZ = [ix + Math.cos(y) * 1.66 + Math.sin(y) * 0.54, iz - Math.sin(y) * 1.66 + Math.cos(y) * 0.54]; add(END.thimble[f('thimble')], ...(f('thimble') === 'given' ? [{ e: 5, a: [c[0] + 0.62, 0.92, c[1] + 0.8], b: [c[0] + 0.5, 0.82, c[1] + 0.62], at: [c[0], 0.56, c[1]], fov: 30 } as View] : [{ e: 2, a: at2(6.9, 10.7, 1.6), b: at2(6.5, 10.1, 1.36), at: at2(5.72, 9.12, 0.77), fov: 32 } as View])); }
    const lan = f('lantern') ?? 'none', SH: View = { e: 5, a: [hx + 15, 3, hz + 16.5], b: [hx + 11, 3.6, hz + 13], at: [hx + 0.3, 5, hz], fov: 40 }; add(END.lantern[lan], lan === 'placed' ? { e: 4, a: [hx + 10, 4.3, hz + 11.5], b: [hx + 7.6, 4.7, hz + 9], at: [hx + 0.4, 4.7, hz], fov: 40 } : lan === 'have' ? { e: 2, a: at2(1.6, 11.4, 1.7), b: at2(1, 9.6, 1.75), at: at2(-0.5, 4.3, 2.05), fov: 36 } : lan === 'none' ? { e: 4, a: [10, 2, -14], b: [9, 2, -13], at: [6.8, 2, -10.4], fov: 40 } : SH, ...(lan === 'placed' ? [SH] : []));
    const r = f('letterRead'), LV: View[] = [{ e: 0, a: [40, 2.4, 12], b: [41, 2.2, 10], at: [58, 5, -8], fov: 50 }, { e: 1, a: [-20, 3, 4], b: [-22, 2.8, 2], at: [-40, 2, -14], fov: 42 }, { e: 2, a: [h1[0], 2.2, h1[1]], b: [h2[0], 2, h2[1]], at: [HOUSE.x, 2.6, HOUSE.z], fov: 46 }, { e: 3, a: [4, 3, 12], b: [2, 3.2, 10], at: [-46, 10, -20], fov: 50 }, { e: 4, a: [-2, 3, 14], b: [-4, 2.8, 12], at: [-47, 6, -19], fov: 46 }, { e: 5, a: [ix + 5, 1.9, iz - 7.6], b: [ix + 4, 1.7, iz - 6], at: [ix, 1.25, iz], fov: 44 }]; add(r == null ? END.unread : END.letter[r], r == null ? LV[2] : LV[r]);
    if ((f('penned')?.length ?? 0) >= 6) add(END.sheep, { e: 2, a: [AT.pen[0] + 8, 3.4, AT.pen[1] + 12], b: [AT.pen[0] + 7, 3, AT.pen[1] + 10.5], at: [AT.pen[0], 0.6, AT.pen[1]], fov: 42 });
    const t = houseAt(5.6, 8.8), c1 = houseAt(9.4, 13.8), c2 = houseAt(8.8, 12.9); l.push({ t: END.last, sec: 9, mark: 'daisy', v: [{ e: 2, me: true, a: [c1[0], 1.9, c1[1]], b: [c2[0], 1.7, c2[1]], at: [t[0], 0.95, t[1]], fov: 38, run: () => this.table() }] }); return l;
  }
  /** Everybody to the table. */
  private table() { const P = G.player, c = Math.cos(HOUSE.yaw), s = Math.sin(HOUSE.yaw), [tx, tz] = houseAt(5.6, 8.8), [a, b] = [-0.8, 0.6], x = tx + c * a + s * b, z = tz - s * a + c * b; P.sit({ pos: V(x, G.terrain.h(x, z), z), yaw: Math.atan2(tx - x, tz - z), h: 0.46 }); P.t = 1; P.pos.set(x, G.terrain.h(x, z), z); this.show(true); const k = G.cast.cat, [kx, kz] = houseAt(7.43, 8.64); k.halt(); k.place(kx, kz, HOUSE.yaw + 0.7); k.set('sit', 40); }
  private show(v: boolean) { G.player.human.root.visible = G.player.umb.group.visible = v; }
  start(kind: 'end' | 'home' = 'end') {
    if (this.on) return; G.wantEnding = false; this.on = true; this.kind = kind; this.veil = false; this.ui ??= new EndUi(); const H = kind === 'home' ? (this.home ??= new Homecoming()) : null; this.q = H ? H.cards() : this.cards(); this.i = -1; this.stats = false; G.mode = 'ending'; for (const e of G.world.eras) e.refresh(); G.player.frozen = true; G.player.carry(null); hold('ending', true); G.hud?.hush(); emit('ending', true, kind); H?.begin(); this.ui.open(() => this.finish(), !!H); this.next();
  }
  /** She has asked for the next one; it waits until this one has been seen at all. */ private on1 = false;
  private next() { this.on1 = false; this.i++; this.t = 0; this.vi = 0; this.page = -DARK; if (this.i >= this.q.length) { this.finish(); return; } this.go(this.q[this.i].v[0]); this.ui.line(null); }
  /** Which picture this is, for the music; none once the last of them has gone out. */ get at() { return this.on && !this.stats && this.i < this.q.length ? this.i : -1; } /** Seconds since it came up; less than nothing while the last one is still going out. */ page = 0; /** By how much the band is ahead. */ lag = 0;
  /** Fades down, changes the age, and fades up again somewhere else. */
  private go(v: View) { this.cut = () => { this.tv = 0; if (G.era !== v.e) { G.world.setEra(v.e); G.enterEra(v.e); G.cast.settle(true); emit('scenery', v.e); } const P = G.player, y = G.terrain.h(v.at[0], v.at[2]); P.seat = null; P.place(v.at[0], v.at[2], 0, y); P.set('ground'); this.show(!!v.me); v.run?.(); v.tick?.(0, 0); if (v.e === 1) for (let i = 0; i < 84; i++) { G.fire.update(1 / 14); G.fx.update(1 / 14); } this.aim(v, 0); G.cam.to({ pos: this.pos.clone(), look: this.look.clone(), fov: this.fov }, 0); }; }
  private fov = 44;
  private aim(v: View, k: number) {
    const q = ease(k) * 0.5 + k * 0.5; this.fov = Array.isArray(v.fov) ? lerp(v.fov[0], v.fov[1], q) : (v.fov ?? 44); if (v.abs) { const l = v.to ?? v.at; this.pos.set(lerp(v.a[0], v.b[0], q), lerp(v.a[1], v.b[1], q), lerp(v.a[2], v.b[2], q)); this.look.set(lerp(v.at[0], l[0], q), lerp(v.at[1], l[1], q), lerp(v.at[2], l[2], q)); return; }
    const x = lerp(v.a[0], v.b[0], q), z = lerp(v.a[2], v.b[2], q); this.pos.set(x, Math.max(lerp(G.terrain.h(v.a[0], v.a[2]) + v.a[1], G.terrain.h(v.b[0], v.b[2]) + v.b[1], q), G.terrain.h(x, z) + 0.5), z); if (innerWidth / innerHeight < 0.8) { const d = V(this.pos.x - v.at[0], 0, this.pos.z - v.at[2]); this.pos.addScaledVector(d, 0.28); } this.look.set(v.at[0], G.terrain.h(v.at[0], v.at[2]) + v.at[1], v.at[2]);
  }
  update(dt: number) {
    if (!this.on) { if (this.veil) { const f = G.r.fx.fade; f.value = Math.max(0, f.value - dt * 1.5); this.veil = f.value > 0; } return; } const f = G.r.fx.fade, sp = settings.reduceMotion ? 6 : 3.2; if (this.stats) { f.value = damp(f.value, 0, 2, dt); return; }
    dt *= 1 + clamp(this.lag * 0.7, -0.08, 0.08); this.page += dt; if (this.cut) { f.value = Math.min(1, f.value + dt * sp); if (f.value >= 1) { this.cut(); this.cut = null; } return; } f.value = Math.max(0, f.value - dt * sp * 0.7);
    const c = this.q[this.i], v = c.v[this.vi]; this.t += dt; this.tv += dt; const part = v.sec ?? c.sec / c.v.length, k = clamp(this.tv / (part + 0.6)); v.tick?.(this.tv, dt); this.aim(v, k); if (G.cam.shot) { G.cam.shot.pos.copy(this.pos); G.cam.shot.look.copy(this.look); G.cam.shot.fov = this.fov; } this.show(!!v.me);
    if (this.t > 0.5 && !this.ui.shown) this.ui.line(c.t, c.mark); if (this.vi + 1 < c.v.length && this.tv > part) { this.vi++; this.go(c.v[this.vi]); return; }
    if (inp.take('act') || inp.take('jump')) this.on1 = true; if (this.on1 && this.t > 0.8) { if (this.i === this.q.length - 1) this.finish(); else this.next(); return; } if (this.t > c.sec) this.next();
  }
  /** The last page. */
  private finish() { if (this.stats) return; if (this.kind === 'home') { this.cut = () => { this.home!.end(); this.cut = null; this.close(); G.r.fx.fade.value = 1; this.veil = true; }; if (G.r.fx.fade.value >= 1) this.cut(); return; } this.stats = true; if (!flag('ended')) { setFlag('ended', true); save.stats.tea++; } if (G.era !== 2 || G.player.state !== 'sit') { G.world.setEra(2); G.enterEra(2); G.cast.settle(true); this.q = this.cards(); const v = this.q[this.q.length - 1].v[0]; this.table(); this.aim(v, 1); G.cam.to({ pos: this.pos.clone(), look: this.look.clone(), fov: this.fov }, 0); } save.era = 2; save.inMachine = false; writeSave(); emit('ended'); this.ui.stats(() => this.close()); }
  /** Broken off, and none of it has happened. */
  quit() { if (!this.on) return; if (this.kind === 'home') this.home!.strike(); this.on = this.stats = this.veil = false; this.cut = null; this.ui.close(); G.r.fx.fade.value = 0; hold('ending', false); this.show(true); G.player.frozen = false; G.mode = 'play'; emit('ending', false); }
  /** Back into the afternoon. */
  close() { this.on = false; this.stats = false; this.ui.close(); G.r.fx.fade.value = 0; hold('ending', false); this.show(true); const [x, z] = houseAt(visiting() ? 4.5 : 3.2, 11.6), P = G.player; P.stand(x, z, G.terrain.h(x, z)); P.yaw = HOUSE.yaw + 0.4; P.frozen = false; G.cam.to(null, 1.4); G.mode = 'play'; writeSave(); emit('ending', false); }
}
