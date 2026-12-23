import * as THREE from 'three';
import { emit, G } from '../core/g';
import { inp } from '../core/input';
import { tx } from '../core/i18n';
import { clamp, damp, lerp, smooth, wrapPi } from '../core/math';
import { AT } from '../world/layout';
import { act, after } from './interact';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type St = 'free' | 'come' | 'bow' | 'ride' | 'climb' | 'top' | 'down';
/** Where she stands to put a passenger on the nest, and which way she faces. */
const [PX, PZ] = AT.pinnacle; export const STAND = { x: 61.6, z: PZ + 11.9, yaw: 0 }; STAND.yaw = Math.atan2(PX - STAND.x, PZ - STAND.z);
/** The matriarch: called with ferns, ridden on the crown of her head, and tall enough to reach the nest. */
export class Ride {
  st: St = 'free'; t = 0; private o0: any; private from = { x: 0, z: 0, yaw: 0 }; private look = 0;
  get b() { return G.cast.matriarch; } get on() { return this.st === 'ride' || this.st === 'climb' || this.st === 'top'; }
  init() {
    const ferns = V(47.5, G.terrain.h(47.5, 4.5), 4.5), P = () => G.player;
    act({ id: 'ferns', era: 0, at: (o) => o.copy(ferns).setY(ferns.y + 0.7), r: 2.4, label: tx('Pick some ferns', 'Petik pakis'), when: () => P().hand.kind !== 'fern' && this.st === 'free', run: () => P().act('kneel', 1.3, () => { P().carry('fern'); emit('pick', 'fern'); }, 0.6) });
    act({ id: 'call', era: 0, at: (o) => this.b.q.headAt(o).setY(P().pos.y + 1.9), r: 30, up: 40, label: tx('Hold up the ferns', 'Acungkan pakisnya'), rank: -8, when: () => P().hand.kind === 'fern' && this.st === 'free', run: () => { P().act('wave', 1.2); this.call(); } });
    act({ id: 'mount', era: 0, at: (o) => this.b.q.crown.getWorldPosition(o), r: 3.4, rank: 2, label: tx('Climb on', 'Naik'), when: () => this.st === 'bow' && this.t > 1.6, run: () => this.mount() });
    act({ id: 'getoff', era: 0, at: (o) => o.copy(P().pos).setY(P().pos.y + 1.2), r: 9, up: 9, in: ['ride'], label: tx('Get down', 'Turun'), when: () => this.st === 'ride' && this.t > 2 && this.b.v < 0.6 && inp.x === 0 && inp.y === 0, run: () => this.go('down') });
    act({ id: 'stepoff', era: 0, at: (o) => o.set(PX, G.terrain.h(PX, PZ) + 26, PZ), r: 12, up: 20, rank: 3, in: ['ride'], label: tx('Step off on to the rock', 'Melangkah ke puncak batu'), when: () => this.st === 'top' && this.t > 1.2, run: () => this.stepOff() });
  }
  private go(s: St) { this.st = s; this.t = 0; }
  /** She has noticed the ferns. */
  call() { const b = this.b; G.cast.busy.add(b); this.o0 ??= b.o; b.o = { ...this.o0, walk: 2.5, turn: 0.55, r: 1.35 }; b.halt(); emit('animal', 'longneck', b.pos, b.s); this.go('come'); }
  private release() { const b = this.b; b.o = this.o0; this.o0 = null; b.q.goal.rear = 0; b.q.hands = null; b.q.reach = null; b.home = { x: b.pos.x, z: b.pos.z }; b.set('idle', 6); b.pose('stand'); G.cast.busy.delete(b); this.go('free'); }
  private mount() {
    const b = this.b, p = G.player; p.carry(null); emit('animal', 'munch', b.pos, 1); p.sit({ obj: b.q.crown, pos: V(0, 0, 0), yaw: 0, h: 0.2, pose: 'ride' }); b.q.look = null; after(0.7, () => { b.q.reach = null; b.pose('alert'); }); this.go('ride'); emit('ridden', true); this.look = 0;
  }
  private stepOff() { const p = G.player, y = G.terrain.h(PX, PZ) + 25.05, a = p.pos.clone(), q = V(PX - 0.1, y, PZ + 0.55), yaw = Math.atan2(q.x - a.x, q.z - a.z); p.stand(a.x, a.z, a.y); p.yaw = yaw; p.vault(a, q, yaw); emit('ridden', false); after(2.2, () => this.go('down')); this.b.pose('stand'); this.go('down'); this.t = -1.6; }
  reset() { if (this.st !== 'free') this.release(); const b = this.b; b.halt(); b.place(55, -6, -1.4); b.home = { x: 55, z: -6 }; }
  update(dt: number) {
    this.t += dt; const b = this.b, q = b.q, p = G.player, g = q.goal; if (G.era !== 0) { if (this.st !== 'free') { if (this.on) p.stand(b.pos.x + 4, b.pos.z + 2, G.terrain.h(b.pos.x + 4, b.pos.z + 2)); this.release(); } return; }
    p.camScale = damp(p.camScale, this.on ? 2.3 : 1, 2, dt); q.reachW = damp(q.reachW, q.reach ? 1 : 0, this.st === 'top' || this.st === 'climb' ? 1.6 : 2.4, dt); if (this.st === 'free') return;
    const reachLen = b.d.neck.n * b.d.neck.seg * b.s;
    if (this.st === 'come' || this.st === 'bow') {
      const d = b.dist(), want = reachLen * 0.78; if (p.hand.kind !== 'fern' && this.st === 'come') { this.release(); return; } q.look = q.reach ? null : V(p.pos.x, p.pos.y + 1.6, p.pos.z);
      if (d > want + 1.6) { b.pose('stand'); q.reach = null; if (!b.to || Math.hypot(b.to.x - p.pos.x, b.to.z - p.pos.z) > 1.5) b.go(p.pos.x, p.pos.z, d > 26, want); if (this.st === 'bow') this.go('come'); if (d > 60 || this.t > 50) this.release(); return; }
      if (d < want - 4 && b.free(b.pos.x - Math.sin(b.yaw) * 3, b.pos.z - Math.cos(b.yaw) * 3)) { b.halt(); } else b.halt(); b.face = b.bearing(); const off = Math.abs(wrapPi(b.bearing() - b.yaw)); if (off < 0.5) { if (this.st === 'come') this.go('bow'); }
      if (this.st === 'bow') { if (p.state === 'ground' && !q.reach) { const dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z, l = Math.hypot(dx, dz), k = 1.9; this.from.x = p.pos.x + (dx / l) * k; this.from.z = p.pos.z + (dz / l) * k; q.reach = V(this.from.x, G.terrain.h(this.from.x, this.from.z) + 0.75, this.from.z); b.pose('down'); emit('animal', 'huff', b.pos, 1); } else if (q.reach && Math.hypot(q.reach.x - p.pos.x, q.reach.z - p.pos.z) > 5) { q.reach = null; } if (this.t > 60) this.release(); }
      return;
    }
    if (this.st === 'ride') {
      if (p.state !== 'ride') { this.release(); return; } b.pose('alert'); q.look = null; const yaw = G.cam.yaw, m = Math.hypot(inp.x, inp.y), wx = -Math.sin(yaw) * inp.y + Math.cos(yaw) * inp.x, wz = -Math.cos(yaw) * inp.y - Math.sin(yaw) * inp.x;
      if (m > 0.2 && this.t > 1.2) { const a = Math.atan2(wx, wz); b.go(b.pos.x + Math.sin(a) * 14, b.pos.z + Math.cos(a) * 14, !!inp.held.sprint, 1); } else b.halt();
      if (Math.hypot(b.pos.x - STAND.x, b.pos.z - STAND.z) < 13 && this.t > 3) { this.from = { x: b.pos.x, z: b.pos.z, yaw: b.yaw }; b.go(STAND.x, STAND.z, false, 0.6, () => { b.face = STAND.yaw; }); this.go('climb'); } return;
    }
    if (this.st === 'climb') { // the last few steps are hers
      if (p.state !== 'ride') { this.release(); return; } const d = Math.hypot(b.pos.x - STAND.x, b.pos.z - STAND.z); if (!b.to) b.face = STAND.yaw; const off = Math.abs(wrapPi(STAND.yaw - b.yaw)); if (d > 1.2 && !b.to) b.go(STAND.x, STAND.z, false, 0.6); if (this.t > 22 && d > 1.2) { b.pos.x = damp(b.pos.x, STAND.x, 1, dt); b.pos.z = damp(b.pos.z, STAND.z, 1, dt); }
      if (d < 1.3 && off < 0.12) { this.go('top'); emit('animal', 'longneck', b.pos, b.s); } return;
    }
    if (this.st === 'top') { const y0 = G.terrain.h(PX, PZ), k = smooth(0, 2.6, this.t); g.rear = lerp(0, 1.12, k); b.pos.x = damp(b.pos.x, STAND.x, 1.5, dt); b.pos.z = damp(b.pos.z, STAND.z, 1.5, dt); b.face = STAND.yaw; const c = Math.cos(STAND.yaw), s = Math.sin(STAND.yaw), hand = (sd: number) => V(PX - s * 3.9 + c * sd * 1.5, y0 + 13.2 + sd * 0.5, PZ - c * 3.9 - s * sd * 1.5); q.hands = [hand(1), hand(-1)]; q.reach = V(PX - s * 2.9, y0 + 25.2, PZ - c * 2.9); if (this.t > 40) this.go('down'); return; }
    if (this.st === 'down') { g.rear = damp(g.rear, 0, 1.4, dt); q.reach = null; if (g.rear < 0.05) { q.hands = null; if (p.state === 'ride') { b.pose('down'); const ground = G.terrain.h(b.pos.x + Math.sin(b.yaw) * reachLen * 0.8, b.pos.z + Math.cos(b.yaw) * reachLen * 0.8); q.reach = V(b.pos.x + Math.sin(b.yaw) * reachLen * 0.84, ground + 0.8, b.pos.z + Math.cos(b.yaw) * reachLen * 0.84); if (this.t > 3.6) { const h = q.crown.getWorldPosition(V()), x = h.x + Math.cos(b.yaw) * 1.6, z = h.z - Math.sin(b.yaw) * 1.6; p.stand(x, z, G.terrain.h(x, z)); emit('ridden', false); this.release(); } } else if (this.t > 1) this.release(); } return; }
    void clamp;
  }
}
