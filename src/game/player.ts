import * as THREE from 'three';
import { G, emit, on } from '../core/g';
import { clamp, damp, dampAngle, ease, lerp, smooth, Spring, TAU, turnTo, wrapPi } from '../core/math';
import { inp } from '../core/input';
import { settings } from '../core/settings';
import { save } from '../core/state';
import { Human, Pose, type Feeling, type Look } from '../actors/human';
import { Biped } from '../actors/biped';
import { HULL, Umbrella } from '../actors/umbrella';
import { ceilingAt, groundAt, pushOut, type Col } from '../world/colliders';
import { pathDist } from '../world/terrain';
import { U } from '../render/uniforms';
import { InHand, type Item } from './items';
import type { Brolly } from './brolly';
import { Pastimes } from './pastimes';
import { Skiff } from './skiff';

type V = THREE.Vector3; const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0);
export const MERRYN: Look = { style: 'merryn', head: 1.14, skin: '#fbcfb8', hair: '#c4551f', tip: '#ee8a3c', root: '#9a3716', coat: 0.67, scarf: '#d8432d', bag: true, face: { iris: ['#4fd0a0', '#0d4a48'], lash: '#3a1a18', brow: '#74301a', eye: [0.29, 0.262, 0.188, 0.530], lid: -0.1, lashes: 1.02, blush: 0.5, mouth: 0.115, lip: '#7a2c28' }, swing: [{ at: [0.114, -0.028, 0.062], n: 3, seg: 0.048 }, { at: [-0.114, -0.028, 0.062], n: 3, seg: 0.048 }] };
export type State = 'ground' | 'air' | 'glide' | 'dive' | 'slide' | 'mantle' | 'roll' | 'zip' | 'swim' | 'under' | 'boat' | 'sit' | 'ride' | 'act' | 'swing' | 'plunge' | 'hurt' | 'fish' | 'finale';
export interface Zip { a: V; b: V; name?: string }
export interface Lift { x: number; z: number; r: number; y0: number; y1: number; v: number; pulse?: () => number }
const R = 0.3, H = 1.7, FLAT: [number, number] = [0, 0];
/** Where the left hand goes with something in it. */
const HOLD: Record<Item, [number, number, number]> = { torch: [0.2, -0.1, 0.33], carrot: [0.2, -0.2, 0.36], fern: [0.2, -0.02, 0.36], lantern: [0.25, -0.24, 0.24], tin: [0.06, -0.3, 0.3], seed: [0.12, -0.24, 0.32], stick: [0.24, -0.3, 0.22] };

/** Somewhere to sit. On an animal it also says how to sit. */
export interface Seat {
  obj?: THREE.Object3D; pos: V; yaw: number; /** Height of the hips above `pos`. */ h: number; pose?: 'sit' | 'ride' | 'lean'; /** What the right hand holds on to, measured like `pos`. */ hold?: V;
  /** Astride: where the left foot goes and how far the knees point outwards. */ legs?: [number, number, number, number]; /** The left hand; the right one mirrors it. */ grip?: [number, number, number]; /** Right hand in the air. */ cheer?: number; /** Leaning into it. */ lean?: number; /** Up and down in the saddle, metres. */ bob?: number;
  /** How fast the seat is going: the camera and the wind want to know. */ vel?: V; eye?: number; /** Seconds it takes to get on, and how high the hop is. */ hop?: [number, number]; /** Keeps the coat outside the animal. */ room?: (p: V, gap: number) => void;
}
export class Player {
  pos = V3(3, 3, 5); vel = V3(); yaw = 0; state: State = 'ground'; t = 0; human = new Human(MERRYN, 1); umb = new Umbrella().warm(); /** The same thing upside down. */ skiff = new Skiff(); biped = new Biped(); /** What happens while nobody is steering. */ idle = new Pastimes();
  col: Col | null = null; airborne = false; eye = 1.45; camScale = 1; torch = false; shield = false; brace = 0; surf = 'grass'; safe = V3(3, 3, 5); lift = 0;
  /** Scripted control: walk here, then call back. */ goal: { x: number; z: number; run?: boolean; done?: () => void; near?: number } | null = null;
  /** What is in the left hand. */ hand = new InHand(); frozen = false; seat: Seat | null = null; /** How the seat is tipped, seen from the person in it. */ private tilt = new THREE.Quaternion();
  /** A part in a film: has the last word on the pose. */ part: ((P: Pose, h: Human, dt: number) => void) | null = null;
  /** While this is set it moves the player, and nothing else does: a wind with a purpose. */ led: ((dt: number, p: Player) => void) | null = null;
  spd = 0; private coyote = 0; private buffer = 0; fallTop = 0; private stepOff = 0; private floor: { c: any; y: number } = { c: null, y: 0 }; private open = 0; private openV = 0; private land = new Spring(0, 2.6, 0.55); private roll = 0; private lastYaw = 0; private stroke = 0;
  private zip: { z: Zip; s: number; v: number; len: number } | null = null; private mant: { a: V; b: V; yaw: number; /** A hop rather than a climb. */ hop?: boolean } | null = null; private action: { name: string; dur: number; cb?: () => void; at: number } | null = null; private air = 0; private under = 0; private stuck = 0; private jumpHeld = false; wantUmb = false; sprinting = false; private free = false; private swing = new Spring(0, 0.55, 0.12); private hop = 0;
  constructor() {
    this.biped.onStep = (i, v) => { if (this.airborne || this.state === 'ride' || this.state === 'sit' || this.state === 'zip') return; /* carried: the feet follow, but they are not walking */ const f = this.biped.feet[i].p; emit('step', this.surf, v, f.x, f.y, f.z); };
    this.biped.reset(this.pos, 0); this.human.feet = this.biped.out; const flash = (e: string, f: Feeling, sec: number) => on(e, () => { if (!G.talk?.active) this.human.feel(f, sec); });
    flash('shard', 'joy', 3.6); flash('sight', 'surprise', 1.5); flash('found', 'happy', 2.2); flash('cause', 'surprise', 1.8); flash('effect', 'surprise', 1.6); flash('bounce', 'joy', 1.1); flash('refuse', 'worry', 1.4); flash('torchout', 'wince', 1.2); flash('penned', 'happy', 1.4); flash('ice', 'surprise', 1.2);
    on('land', (_: any, v: number) => { if (v > 9 && !G.talk?.active) this.human.feel('wince', 0.55); });
  }
  /** Other clothes, other hair, another umbrella; the same person. */
  dress(h: Human, u: Umbrella) {
    const o = this.human, w = this.umb; if (h === o) return; h.goal = new Pose(); h.pose.approach(o.pose, 999, 1); h.feet = this.biped.out; h.footW = o.footW; h.yaw = o.yaw; h.root.visible = o.root.visible; o.feet = null; u.group.position.copy(w.group.position); u.group.quaternion.copy(w.group.quaternion); u.group.scale.copy(w.group.scale); u.group.visible = w.group.visible; this.human = h; this.umb = u; G.angler?.clip(u); this.wears = 'calm';
  }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  set(s: State) { if (s === this.state) return; const was = this.state; this.state = s; this.t = 0; if (s === 'boat') this.skiff.begin(this); emit('state', s, was); }
  /** Moves the player outright (arrivals, safety, loading). */
  place(x: number, z: number, yaw = this.yaw, y?: number) {
    this.pos.set(x, y ?? groundAt(x, z, 60).y, z); if (y == null) this.pos.y = groundAt(x, z, G.terrain.h(x, z) + 0.6).y; this.vel.set(0, 0, 0); this.yaw = this.lastYaw = yaw; this.spd = 0; this.set('ground'); this.seat = null; this.zip = null; this.led = null; this.goal = null; this.wantUmb = false; this.safe.copy(this.pos); this.biped.reset(this.pos, yaw); this.stepOff = 0; this.idle.turn = this.idle.still = 0;
  }
  sit(seat: Player['seat']) { this.sitFrom.copy(this.pos); this.seat = seat; this.set(seat.pose === 'ride' ? 'ride' : 'sit'); this.t = 0; this.airborne = false; this.vel.set(0, 0, 0); }
  private sitFrom = V3();
  stand(x?: number, z?: number, y?: number) { this.seat = null; if (x != null) this.pos.set(x, y ?? this.pos.y, z); this.vel.set(0, 0, 0); this.spd = 0; this.set('ground'); this.biped.reset(this.pos, this.yaw); }
  /** A short piece of business with the hands; `cb` fires at the moment it matters. */
  act(name: 'kneel' | 'reach' | 'stamp' | 'throw' | 'drink' | 'wave' | 'read', dur = 1.2, cb?: () => void, at = 0.5) { emit('deed', name); this.action = { name, dur, cb, at }; this.vel.set(0, 0, 0); this.spd = 0; this.set('act'); }
  /** A scripted climb from one place to another: on to the nest, over a wall. */
  /** Over a small gap, on to something known to bear. */
  leapTo(to: V, yaw: number) { this.vault(this.pos, to, yaw, true); }
  vault(a: V, b: V, yaw: number, hop = false) { this.mant = { a: a.clone(), b: b.clone(), yaw, hop }; this.wantUmb = false; this.airborne = true; this.set('mantle'); emit(hop ? 'jump' : 'mantle'); }
  ride(z: Zip, s: number) { this.zip = { z, s, v: 2.5, len: z.a.distanceTo(z.b) }; this.set('zip'); emit('zip'); }
  carry(k: Item | null) { this.hand.set(k); this.torch = k === 'torch'; if (!this.torch) this.shield = false; emit('carry', k); }
  goTo(x: number, z: number, done?: () => void, run = false, near = 0.35) { this.goal = { x, z, done, run, near }; }

  /** Only when running is switched on and off instead of held. */ running = false;
  update(dt: number) {
    if (!settings.sprintToggle) this.running = false; else { if (inp.hit('sprint') && G.mode === 'play') this.running = !this.running; if (this.state === 'ground' && !this.airborne && Math.hypot(inp.x, inp.y) < 0.1) this.running = false; }
    const n = Math.max(1, Math.ceil(dt / 0.0205)); for (let i = 0; i < n; i++) this.step(dt / n, i === 0);
    this.animate(dt);
  }
  private intent() {
    let x = inp.x, y = inp.y, sprint = settings.sprintToggle ? this.running : !!inp.held.sprint;
    if (this.frozen || G.mode !== 'play') { x = y = 0; sprint = false; }
    const yaw = G.cam.yaw; let wx = -Math.sin(yaw) * y + Math.cos(yaw) * x, wz = -Math.cos(yaw) * y - Math.sin(yaw) * x, m = Math.hypot(wx, wz);
    if (this.goal) {
      const dx = this.goal.x - this.pos.x, dz = this.goal.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < this.goal.near) { const f = this.goal.done; this.goal = null; m = wx = wz = 0; f?.(); } else { m = this.goal.run ? 1 : clamp(d, 0.3, 0.55); wx = (dx / d) * m; wz = (dz / d) * m; sprint = false; }
    }
    return { x: wx, z: wz, m: Math.min(1, m), sprint };
  }
  private step(dt: number, first: boolean) {
    this.t += dt; if (this.led) { this.airborne = this.state !== 'ground'; this.fallTop = this.pos.y; this.col = null; this.led(dt, this); return; } const { pos, vel } = this, ter = G.terrain, water = U.uWater.value, ice = G.iceY != null, I = this.intent(), play = G.mode === 'play' && !this.frozen;
    const press = first && play && inp.hit('jump'), hold = play && !!inp.held.jump; if (press) this.buffer = 0.13; else this.buffer -= dt; if (!hold) this.jumpHeld = false;
    const bed = ter.h(pos.x, pos.z), depth = ice ? 0 : water - bed;
    this.lift = 0; for (const l of (G.lifts ?? []) as Lift[]) { const d = Math.hypot(pos.x - l.x, pos.z - l.z); if (d < l.r && pos.y > l.y0 - 1 && pos.y < l.y1) this.lift = Math.max(this.lift, l.v * smooth(l.r, l.r * 0.55, d) * smooth(l.y1, l.y1 - 3, pos.y) * (l.pulse?.() ?? 1)); }
    this.sprinting = I.sprint; const B = G.brolly as Brolly | undefined, guard = !!B?.guarding && this.state === 'ground'; const face = (rate: number) => { if (I.m > 0.05) this.yaw = turnTo(this.yaw, Math.atan2(I.x, I.z), rate * dt); };

    switch (this.state) {
      case 'ground': {
        const wade = clamp((depth - 0.35) / 0.8), heavy = this.shield ? 0.42 : 1, wind = this.brace > 0.2 && !this.shield ? 1 - 0.35 * this.brace : 1;
        let want = I.m < 0.06 ? 0 : I.sprint && !this.shield ? 7.2 : I.m < 0.62 ? 1.6 : 4; if (this.torch) want = Math.min(want, 4.6); want *= (1 - wade * 0.55) * heavy * wind;
        const nor = ter.normal(pos.x, pos.z, V3()), on = !this.col || this.col.t === 'd'; if (on && want) { const up = -(nor.x * Math.sin(this.yaw) + nor.z * Math.cos(this.yaw)); want *= clamp(1 - up * 0.75, 0.35, 1.25); }
        if (guard) { // behind the umbrella one goes sideways, and slowly
          const w = I.m < 0.06 ? 0 : (I.m < 0.62 ? 1.2 : 2.3) * (1 - wade * 0.5), l = I.m || 1, h = B.heading(this); vel.x = damp(vel.x, (I.x / l) * w, 11, dt); vel.z = damp(vel.z, (I.z / l) * w, 11, dt); vel.y = 0; this.spd = Math.hypot(vel.x, vel.z); if (h != null) this.yaw = turnTo(this.yaw, h, 9 * dt); else face(3);
        } else {
        face(lerp(13, 5.2, clamp(this.spd / 7.2))); const off = I.m > 0.05 ? Math.abs(wrapPi(Math.atan2(I.x, I.z) - this.yaw)) : 0; want *= off > 1.2 ? 0.3 : 1;
        this.spd += clamp(want - this.spd, -17 * dt, 11 * dt); vel.set(Math.sin(this.yaw) * this.spd, 0, Math.cos(this.yaw) * this.spd); if (B && B.drawn > 0 && I.m < 0.05 && this.spd < 0.4) { const h = B.heading(this); if (h != null) this.yaw = turnTo(this.yaw, h, 5 * dt); }
        }
        const px = pos.x, pz = pos.z; pos.x += vel.x * dt; pos.z += vel.z * dt; if (this.col?.vx != null) { pos.x += this.col.vx * dt; pos.z += this.col.vz * dt; }
        const hit = this.collide(); if (this.spd > 0.5) { const m = Math.hypot(pos.x - px, pos.z - pz) / dt; if (m < this.spd * 0.6) this.spd = Math.max(m, 0.4); }
        if (!this.torch && hit && I.m > 0.5 && this.t > 0.2 && this.buffer > 0 && this.tryMantle()) break;
        if (!this.footing()) break;
        if (on && nor.y < 0.715 && !ice && pos.y > water + 1.05) { this.set('slide'); break; } // a bank by the water can always be scrambled up
        if (this.buffer > 0) {
          if (guard) { this.buffer = 0; B.dodge(this, I); break; } if (this.torch) { this.buffer = 0; if (settings.umbrellaToggle) this.shield = !this.shield; } else this.jump();
        }
        if (this.torch && !settings.umbrellaToggle) this.shield = hold; if (!this.torch) this.shield = false;
        if (!ice && depth > 1.32 && pos.y < water - 1.25) { this.set('swim'); emit('splash', pos.x, pos.z, 0.6); }
        if (this.t > 0.6 && Math.hypot(pos.x, pos.z) < 112 && nor.y > 0.8) this.safe.copy(pos);
        break;
      }
      case 'slide': {
        const n = ter.normal(pos.x, pos.z, V3()), dx = n.x, dz = n.z, l = Math.hypot(dx, dz) || 1; vel.x += (dx / l) * (1 - n.y) * 30 * dt + I.x * 5 * dt; vel.z += (dz / l) * (1 - n.y) * 30 * dt + I.z * 5 * dt;
        const v = Math.hypot(vel.x, vel.z), k = Math.exp(-(n.y > 0.8 ? 2.2 : 0.35) * dt); vel.x *= k; vel.z *= k; if (v > 10.6) { vel.x *= 10.6 / v; vel.z *= 10.6 / v; } if (v > 0.6) this.yaw = dampAngle(this.yaw, Math.atan2(vel.x, vel.z), 7, dt);
        pos.x += vel.x * dt; pos.z += vel.z * dt; this.collide(); const g = groundAt(pos.x, pos.z, pos.y + 0.3); if (pos.y - g.y > 0.7) { this.airborne = true; this.fallTop = pos.y; vel.y = 0; this.set('air'); break; } pos.y = g.y; this.col = g.col; this.spd = v;
        if (this.buffer > 0) { this.jump(); break; } if ((n.y > 0.8 && this.t > 0.25 && v < 6.5) || g.col || v < 0.4 && this.t > 0.6) this.set('ground'); if (depth > 1.32 && !ice) this.set('swim');
        break;
      }
      case 'air': {
        this.coyote -= dt; vel.y -= (vel.y > 0 && hold && this.jumpHeld ? 13.5 : 21) * dt; vel.y = Math.max(vel.y, -26);
        const cap = Math.max(this.spd, 4.4); vel.x += I.x * 11 * dt; vel.z += I.z * 11 * dt; const v = this.speed; if (v > cap) { vel.x *= cap / v; vel.z *= cap / v; } if (I.m > 0.1) this.yaw = turnTo(this.yaw, Math.atan2(I.x, I.z), 6 * dt);
        this.fallTop = Math.max(this.fallTop, pos.y);
        if (press && this.coyote > 0 && this.hop) { this.jump(); break; }
        const drop = pos.y - groundAt(pos.x, pos.z, pos.y).y;
        if (((press && this.t > 0.07) || (this.wantUmb && hold && !settings.umbrellaToggle)) && !this.torch && drop > 0.7) { this.openUmbrella(); break; }
        if (I.m > 0.4 && vel.y < 3.5 && !this.torch && this.tryMantle()) break;
        this.fly(dt); break;
      }
      case 'glide': case 'dive': {
        const diving = play && I.sprint, sp0 = this.speed; if (diving && this.state === 'glide') this.set('dive'); else if (!diving && this.state === 'dive') this.set('glide');
        const turn = I.m > 0.1 ? wrapPi(Math.atan2(I.x, I.z) - this.yaw) : 0; this.yaw += clamp(turn, -1, 1) * (this.state === 'dive' ? 1.5 : 2.5) * dt; this.roll = damp(this.roll, clamp(-turn, -1, 1) * 0.5, 4, dt);
        let sp = sp0;
        if (this.state === 'dive') { sp = damp(sp, 16.5, 0.85, dt); vel.y = damp(vel.y, -15.5, 1.5, dt); }
        else { // speed from a dive is spent on height
          const cruise = I.m > 0.1 ? lerp(4.6, 6.4, clamp(Math.cos(turn))) : 3.2, extra = Math.max(0, sp - 7); sp = damp(sp, cruise, sp > cruise ? 0.62 : 1.6, dt);
          vel.y = damp(vel.y, -1.45 + extra * 1.05 + this.lift * 1.0, vel.y < -3 ? 3.4 : 2.6, dt);
        }
        const edge = Math.hypot(pos.x, pos.z); vel.x = Math.sin(this.yaw) * sp; vel.z = Math.cos(this.yaw) * sp; if (edge > 108) { const k = (edge - 108) * 1.1; vel.x -= (pos.x / edge) * k; vel.z -= (pos.z / edge) * k; }
        this.spd = sp; this.fallTop = this.state === 'glide' ? pos.y : Math.max(this.fallTop - 9 * dt, pos.y);
        if ((settings.umbrellaToggle ? press && this.t > 0.15 : !hold && this.t > 0.1 && this.wantUmb) && this.state === 'glide') { this.wantUmb = false; this.set('air'); this.t = 0.2; break; }
        if (I.m > 0.4 && this.state === 'glide' && this.t > 0.4 && this.tryMantle()) break;
        save.stats.flown += this.speed * dt; this.fly(dt); break;
      }
      case 'mantle': { const m = this.mant; if (m.hop) { const k = clamp(this.t / 0.5); pos.lerpVectors(m.a, m.b, k); pos.y = lerp(m.a.y, m.b.y, smooth(0, 0.85, k)) + Math.sin(Math.PI * k) * 0.36; this.yaw = dampAngle(this.yaw, m.yaw, 14, dt); vel.set((m.b.x - m.a.x) * 2, Math.cos(Math.PI * k) * 2.2, (m.b.z - m.a.z) * 2); if (k >= 1) { pos.copy(m.b); vel.set(0, 0, 0); this.spd = 1.2; this.land.kick(-0.5); this.set('ground'); this.biped.reset(pos, this.yaw); const wet = depth > 0.04 && pos.y < water; emit('step', wet ? 'water' : 'dirt', 2, pos.x, pos.y, pos.z); } break; }
        const k = clamp(this.t / 0.62); pos.x = lerp(m.a.x, m.b.x, ease(clamp((k - 0.42) / 0.58))); pos.z = lerp(m.a.z, m.b.z, ease(clamp((k - 0.42) / 0.58))); pos.y = lerp(m.a.y, m.b.y, ease(clamp(k / 0.74))); this.yaw = dampAngle(this.yaw, m.yaw, 14, dt); vel.set(0, 0, 0); if (k >= 1) { pos.copy(m.b); this.spd = 1.4; this.land.set(0); this.set('ground'); this.biped.reset(pos, this.yaw); } break; }
      case 'roll': { const sp = lerp(7, 4, clamp(this.t / 0.55)); this.spd = sp; vel.set(Math.sin(this.yaw) * sp, 0, Math.cos(this.yaw) * sp); pos.x += vel.x * dt; pos.z += vel.z * dt; this.collide(); const g = groundAt(pos.x, pos.z, pos.y); if (pos.y - g.y > 0.8) { this.fallTop = pos.y; this.set('air'); break; } pos.y = g.y; this.col = g.col; if (this.t > 0.55) { this.set('ground'); this.biped.reset(pos, this.yaw); } break; }
      case 'zip': {
        const z = this.zip, d = z.z.b.clone().sub(z.z.a), slope = -d.y / z.len; z.v = clamp(z.v + (slope * 13 - z.v * 0.16) * dt, 2, 15); z.s += z.v * dt; const k = z.s / z.len, sag = Math.sin(clamp(k) * Math.PI) * z.len * 0.022;
        pos.copy(z.z.a).addScaledVector(d, clamp(k)).y -= sag + 2.28; vel.copy(d).multiplyScalar(z.v / z.len); this.spd = z.v; this.yaw = dampAngle(this.yaw, Math.atan2(d.x, d.z), 8, dt); this.airborne = true;
        if (k >= 0.985 || (press && this.t > 0.3)) { vel.y = press ? 4.5 : 1; this.fallTop = pos.y; this.zip = null; this.set('air'); } break;
      }
      case 'swim': {
        const fast = I.m > 0.62 && this.t > 0.9, want = I.m < 0.06 ? 0 : fast ? 2.9 : 1.6; if (I.m > 0.05) this.yaw = turnTo(this.yaw, Math.atan2(I.x, I.z), 3.2 * dt); this.spd = damp(this.spd, want, 1.9, dt); this.stroke += dt * (this.spd < 0.4 ? 0.55 : fast ? 0.95 : 0.72);
        vel.set(Math.sin(this.yaw) * this.spd, 0, Math.cos(this.yaw) * this.spd); this.current(dt); pos.x += vel.x * dt; pos.z += vel.z * dt; this.collide(); pos.y = damp(pos.y, water - 1.38 + Math.sin(G.time * 1.6) * 0.03, 7, dt); this.col = null; this.airborne = false; this.under = 0; save.stats.swum += this.spd * dt;
        const g = groundAt(pos.x, pos.z, pos.y + 0.5, 0.35); if (g.y > water - 1.2) { if (g.y - pos.y < 0.7) { pos.y = g.y; this.set('ground'); this.biped.reset(pos, this.yaw); } }
        if (press) { this.set('boat'); emit('splash', pos.x, pos.z, 0.8); break; } if (I.sprint && depth > 2.1 && this.t > 0.3) { this.set('under'); this.air = 0; emit('splash', pos.x, pos.z, 0.5); break; }
        if (I.m > 0.5 && this.tryMantle()) break; break;
      }
      case 'under': {
        this.air += dt; const down = I.sprint && this.air < 24 ? -1 : 1; const want = I.m < 0.06 ? 0.4 : 2.5; if (I.m > 0.05) this.yaw = turnTo(this.yaw, Math.atan2(I.x, I.z), 2.8 * dt); this.spd = damp(this.spd, want, 1.7, dt); this.stroke += dt * 0.7; this.under = damp(this.under, down < 0 ? 0.55 : -0.5, 2.4, dt);
        vel.set(Math.sin(this.yaw) * this.spd, damp(vel.y, down < 0 ? -1.9 : 2.1, 2.4, dt), Math.cos(this.yaw) * this.spd); this.current(dt); pos.addScaledVector(vel, dt); this.collide(); const floor = groundAt(pos.x, pos.z, pos.y + 0.4).y; if (pos.y < floor - 0.55) { pos.y = floor - 0.55; vel.y = Math.max(vel.y, 0); }
        if (pos.y > water - 1.5 && down > 0) { this.set('swim'); this.t = 1; emit('splash', pos.x, pos.z, 0.5); } if (depth < 1.6) { this.set('swim'); } save.stats.swum += this.spd * dt; break;
      }
      case 'boat': {
        this.skiff.step(dt, this, I); save.stats.swum += this.spd * dt; if (this.state === 'boat' && press && this.t > 0.3) { if (depth > 1.32) { this.set('swim'); this.t = 0; pos.y = water - 1.1; emit('splash', pos.x, pos.z, 0.9); } else this.leapTo(V3(pos.x, Math.max(water - 1.2, groundAt(pos.x, pos.z, water + 0.6).y), pos.z), this.yaw); } break;
      }
      case 'sit': case 'ride': { const s = this.seat; if (!s) { this.set('ground'); break; } if (s.obj) { s.obj.updateWorldMatrix(true, false); pos.copy(s.pos).applyMatrix4(s.obj.matrixWorld); const f = V3(Math.sin(s.yaw), 0, Math.cos(s.yaw)).transformDirection(s.obj.matrixWorld); this.yaw = Math.atan2(f.x, f.z); } else { pos.copy(s.pos); this.yaw = dampAngle(this.yaw, s.yaw, 10, dt); } const [D, up] = s.hop ?? [0.55, 0.12]; if (this.t < D) { const k = ease(this.t / D), y = pos.y; pos.lerpVectors(this.sitFrom, pos, k); pos.y = lerp(this.sitFrom.y, y, ease(clamp(this.t / (D * 0.73)))) + Math.sin(k * Math.PI) * up; } if (s.vel) { vel.copy(s.vel); this.spd = this.speed; } else { vel.set(0, 0, 0); this.spd = 0; } break; }
      case 'fish': case 'finale': vel.set(0, 0, 0); this.spd = 0; this.airborne = false; break;
      case 'swing': case 'plunge': case 'hurt': if (press) this.buffer = 0; if (!B) { this.set('ground'); break; } B.step(dt, this, I, press); break;
      case 'act': { const a = this.action, k = this.t / a.dur; if (a.cb && k >= a.at) { const f = a.cb; a.cb = undefined; f(); } if (k >= 1 && this.state === 'act') { this.action = null; this.set('ground'); } break; }
    }
    if (this.state === 'ground' || this.state === 'slide') save.stats.walked += this.speed * dt;
    this.rescue(dt);
  }
  /** Stands on whatever is underfoot. False when there is nothing: then this is falling. */
  private footing(): boolean {
    const { pos } = this, g = groundAt(pos.x, pos.z, pos.y); this.col = g.col;
    if (pos.y - g.y > 0.55 || (g.col !== null && pos.y - g.y > 0.32)) { this.airborne = true; this.coyote = 0.12; this.fallTop = pos.y; this.vel.y = 0; this.hop = 1; this.set('air'); return false; }
    const up = g.col && g.col === this.floor.c ? (g.col as any).y1 - this.floor.y : 0; if (up) this.biped.lift(up); this.floor.c = g.col; this.floor.y = (g.col as any)?.y1 ?? 0; // a floor that moves takes the feet with it
    this.stepOff += pos.y + up - g.y; if (Math.abs(this.stepOff) > 0.6) this.stepOff = 0; pos.y = g.y; this.airborne = false; return true;
  }
  /** Walls, steps and moving floors for somebody who is busy swinging an umbrella. */
  settle() { this.collide(); if (!this.footing()) return; const d = U.uWater.value - G.terrain.h(this.pos.x, this.pos.z); if (G.iceY == null && d > 1.32 && this.pos.y < U.uWater.value - 1.25) { this.set('swim'); emit('splash', this.pos.x, this.pos.z, 0.6); } }
  /** Out at sea the water quietly brings you home. */
  current(dt: number) { const r = Math.hypot(this.pos.x, this.pos.z); if (r > 104) { const k = (r - 104) * 1.1; this.vel.x -= (this.pos.x / r) * k; this.vel.z -= (this.pos.z / r) * k; } const s = G.giants?.here?.surge(this.pos); if (s) { const k = this.state === 'boat' ? dt * 2.4 : 1; this.vel.x += s.x * k; this.vel.z += s.z * k; } }
  private collide(r = R) { const c = pushOut(this.pos, r, this.pos.y, this.pos.y + H); const e = Math.hypot(this.pos.x, this.pos.z); if (e > 119) { this.pos.x *= 119 / e; this.pos.z *= 119 / e; } return c; }
  fly(dt: number) {
    const { pos, vel } = this, water = U.uWater.value, ice = G.iceY != null; pos.x += vel.x * dt; pos.z += vel.z * dt; this.collide(); const y0 = pos.y; pos.y += vel.y * dt; this.airborne = true;
    if (vel.y > 0) { const c = ceilingAt(pos.x, pos.z, y0 + 1); if (pos.y + H > c) { pos.y = c - H; vel.y = 0; } }
    const g = groundAt(pos.x, pos.z, Math.max(y0, pos.y), 0.12);
    if (!ice && pos.y < water - 0.9 && water - g.y > 1.3) { const v = -vel.y; vel.y = 0; this.wantUmb = false; this.set('swim'); emit('splash', pos.x, pos.z, clamp(v / 8, 0.4, 2)); return; }
    if (pos.y <= g.y && vel.y <= 0.01) {
      pos.y = g.y; this.col = g.col; const fell = this.fallTop - g.y, v = -vel.y; this.airborne = false; this.wantUmb = false; if (g.col?.bounce) { vel.y = g.col.bounce; this.fallTop = pos.y; this.airborne = true; emit('bounce', g.col); this.set('air'); this.t = 0.2; return; }
      emit('land', this.surf, v); G.cam.kick(clamp(v * 0.14, 0, 2.2)); this.land.kick(-clamp(v * 0.13, 0.15, 2.2)); this.biped.reset(pos, this.yaw); this.spd = this.speed; this.set((fell > 5.5 && v > 11 || (this.spd > 8 && v > 5)) && g.col?.tag !== 'longneck' ? 'roll' : 'ground'); // nobody does somersaults on somebody’s back
    }
  }
  private jump() { this.buffer = 0; this.vel.y = 6.1; this.jumpHeld = true; this.hop = 0; this.fallTop = this.pos.y; this.airborne = true; this.coyote = 0; save.stats.jumps++; emit('jump'); this.set('air'); this.pos.y += 0.02; if (!settings.umbrellaToggle) this.wantUmb = true; }
  openUmbrella() { this.wantUmb = true; this.running = false; this.set('glide'); this.vel.y = Math.max(this.vel.y * 0.45, -5); }
  /** Looks for a ledge in front, between knee and overhead height. */
  private tryMantle(): boolean {
    const f = V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), { pos } = this;
    for (const d of [0.5, 0.75]) {
      const x = pos.x + f.x * d, z = pos.z + f.z * d, g = groundAt(x, z, pos.y + 2.15, 0, 0); if (!g.col || g.col.thin && g.y - pos.y < 1.2 || g.col.noStand) continue; const up = g.y - pos.y;
      if (up > 0.5 && up < 2.15 && ceilingAt(x, z, g.y + 0.05) - g.y > 1.5) { const b = V3(x + f.x * 0.12, g.y, z + f.z * 0.12), b2 = groundAt(b.x, b.z, g.y + 0.2, 0.1); if (Math.abs(b2.y - g.y) > 0.25) b.set(x, g.y, z); this.mant = { a: pos.clone(), b, yaw: this.yaw }; this.wantUmb = false; this.set('mantle'); emit('mantle'); return true; }
    }
    return false;
  }
  /** Nobody gets stuck: if the player is wedged or under the world, go back to the last good footing. */
  private rescue(dt: number) {
    if (this.state === 'sit' || this.state === 'ride' || this.state === 'zip' || this.state === 'mantle' || this.state === 'finale') { this.stuck = 0; return; }
    const p = this.pos, low = p.y < G.terrain.h(p.x, p.z) - (this.state === 'under' || this.state === 'swim' || this.state === 'boat' ? 1.6 : 1.2), q = { x: p.x, z: p.z }; pushOut(q, R * 0.8, p.y, p.y + H); const wedged = Math.hypot(q.x - p.x, q.z - p.z) > 0.12;
    this.stuck = low || wedged || !Number.isFinite(p.x + p.y + p.z) ? this.stuck + dt : 0; if (this.stuck > 0.9 || !Number.isFinite(p.x + p.y + p.z)) { this.stuck = 0; if (!Number.isFinite(p.x + p.y + p.z)) p.copy(this.safe); this.place(this.safe.x, this.safe.z, this.yaw, this.safe.y); }
  }
  private surface() {
    const { x, z, y } = this.pos, e = G.era; if (!G.iceY && U.uWater.value - G.terrain.h(x, z) > 0.12 && this.state === 'ground' && !this.col) return 'water'; if (this.col) return this.col.surf ?? (e === 3 ? 'stone' : 'wood'); if (G.iceY != null && G.terrain.h(x, z) < G.iceY) return 'ice';
    if (e === 1) return 'snow'; if (e === 5) return 'sand'; if (y < U.uWater.value + 0.8) return 'sand'; return pathDist(x, z) < 1 ? (e === 3 ? 'stone' : 'dirt') : 'grass';
  }

  private animate(dt: number) {
    const h = this.human, P = h.goal, st = this.state, t = this.t, v = this.speed, water = U.uWater.value; this.surf = this.surface();
    this.stepOff = damp(this.stepOff, 0, 13, dt); const vis = this.pos.clone(); vis.y += this.stepOff;
    const rate = wrapPi(this.yaw - this.lastYaw) / Math.max(dt, 1e-3); this.lastYaw = this.yaw; const B = G.brolly as Brolly | undefined, I = this.idle, fm = st === 'ground' && I.S.free ? 'free' : B?.feet ?? 'walk', busy = (st === 'swing' || st === 'hurt') && !this.airborne, grounded = (st === 'ground' || st === 'slide' || st === 'act' || st === 'fish' || busy) && fm !== 'free', floor = (x: number, z: number, y: number) => groundAt(x, z, y, 0.5, 0).y;
    if (this.free && fm !== 'free' && grounded) this.biped.reset(this.pos, this.yaw + I.turn); this.free = fm === 'free'; let lean0 = 0; const spots = fm === 'walk' && st === 'ground' && grounded ? I.feet(v) : null; this.biped.tip = spots ? I.S.tip : FLAT; if (st === 'fish') this.biped.fight(dt, this.pos, this.yaw, G.angler.stance, floor, 0.2, 0.7); else if (fm === 'fight' && grounded && st !== 'slide' && st !== 'act') this.biped.fight(dt, this.pos, this.yaw, B.stance, floor); else if (spots) this.biped.fight(dt, this.pos, this.yaw + I.turn, spots, (x, z, y) => { const g = floor(x, z, y); return Math.abs(g - this.pos.y) > 0.35 ? this.pos.y : g; }, 0.26, 0.5); else lean0 = this.biped.update(dt, this.pos, st === 'ground' ? this.vel.x : 0, st === 'ground' ? this.vel.z : 0, this.yaw, floor).lean;
    h.footW = damp(h.footW, grounded && st !== 'slide' ? 1 : 0, grounded ? 26 : fm === 'free' ? 34 : 16, dt); const land = this.land.step(0, dt); this.brace = damp(this.brace, st === 'ground' && !this.shield ? G.gustOn?.(this) ?? 0 : 0, 3, dt);
    let k = 13; Object.assign(P, { y: 0, x: 0, z: 0, pitch: 0, roll: 0, yaw: 0, spine: 0.03, bend: 0, twist: 0, headP: 0, headY: 0, headR: 0, tl: 0, tr: 0, kl: 0.12, kr: 0.12, ku: 0.12, fs: 0, gl: 0.3, gr: 0.3, wl: 0, wr: 0, bl: 0, br: 0 });
    P.hl.set(0.215, -0.49, 0.05); P.hr.set(-0.215, -0.49, 0.05); P.el.set(0.4, -0.1, -1); P.er.set(-0.4, -0.1, -1); P.fl.set(0.1, 0, 0); P.fr.set(-0.1, 0, 0);
    const c = G.time, sin = Math.sin, cos = Math.cos, hands = (a: number, b: number, d: number, e = a, f = b, i = d) => { P.hl.set(a, b, d); P.hr.set(-e, f, i); };
    let um: 'back' | 'idle' | 'over' | 'shield' | 'lance' | 'boat' | 'hook' | 'hand' | 'rod' = 'back', open = 0;
    if (st === 'ground') {
      const dirx = sin(this.yaw), dirz = cos(this.yaw), off = this.biped.feet.map((f) => clamp(((f.a.x - this.pos.x) * dirx + (f.a.z - this.pos.z) * dirz) / 0.42, -1.2, 1.2)), run = smooth(2, 5.5, v), mv = smooth(0.2, 1, v), A = lerp(0.13, 0.27, run) * mv, s = (off[0] - off[1]) / 2;
      const lean = v > 0.25 ? lean0 * (B?.guarding ? 0.3 : 1) : 0; P.pitch = lean * 0.55; P.spine = 0.03 + lean * 0.45; P.roll = clamp(-rate * v * 0.012, -0.3, 0.3); P.yaw = s * 0.13; P.twist = -s * lerp(0.16, 0.34, run); P.headP = -lean * 0.55; P.y = this.biped.bob + this.biped.drop / 1 + land * 0.5; P.headY = clamp(rate * 0.09, -0.5, 0.5);
      hands(lerp(0.225, 0.19, run), lerp(-0.485, -0.29, run) + Math.max(0, -off[0]) * 0.12 * run, lerp(0.04, 0.12, run) - off[0] * A, lerp(0.225, 0.19, run), lerp(-0.485, -0.29, run) + Math.max(0, -off[1]) * 0.12 * run, lerp(0.04, 0.12, run) - off[1] * A);
      P.gl = P.gr = lerp(0.3, 0.78, run);
      if (land < -0.02) hands(0.32, -0.36, 0.14 - off[0] * A, 0.32, -0.36, 0.14 - off[1] * A);
      if (this.brace > 0.05) { const b = this.brace; P.pitch += 0.2 * b; P.spine += 0.16 * b; P.headP += 0.22 * b; P.hl.lerp(V3(0.06, 0.05, 0.3), b); P.hr.lerp(V3(-0.12, -0.16, 0.22), b); }
      if (this.hand.kind) P.hl.lerp(V3(...HOLD[this.hand.kind]), 0.92);
      if (this.shield) { um = 'shield'; open = 1; P.hr.set(-0.1, -0.1, 0.3); P.pitch += 0.12; P.y -= 0.06; }
      const wade = clamp((water - this.pos.y - 0.7) / 0.5); if (wade > 0 && G.iceY == null) { P.hl.lerp(V3(0.4, -0.1, 0.12), wade); P.hr.lerp(V3(-0.4, -0.1, 0.12), wade); }
      k = lerp(12, 22, run);
    } else if (st === 'slide') { P.y = -0.34; P.pitch = -0.42; P.spine = 0.2; P.headP = 0.3; P.fl.set(0.13, 0.06, 0.42); P.fr.set(-0.13, 0.0, 0.22); P.tl = -0.3; hands(0.52, -0.05 + sin(c * 9) * 0.05, 0.05, 0.46, 0.08 + cos(c * 8) * 0.05, -0.1); }
    else if (st === 'air' || (st === 'mantle' && this.mant?.hop)) {
      const up = clamp(this.vel.y / 5, -1, 1), f = clamp(-this.vel.y / 12); P.fs = 1; P.pitch = 0.08 + v * 0.018; hands(0.36 + f * 0.16, lerp(-0.25, 0.1, up * 0.5 + 0.5) + f * 0.2 + sin(c * 13) * 0.05 * f, 0.18 - f * 0.12, 0.4 + f * 0.12, lerp(-0.2, -0.05, up * 0.5 + 0.5) + f * 0.25 + cos(c * 12) * 0.05 * f, 0.05); P.fl.set(0.1, 0.2 - f * 0.12, 0.16); P.fr.set(-0.1, 0.1, -0.24 + f * 0.1); P.tl = 0.35; P.tr = 0.8; k = 11;
    } else if (st === 'glide' || st === 'dive') {
      const a = this.swing.step(clamp(-rate * 0.16, -0.5, 0.5) + this.roll * 0.3, dt); P.fs = 1; P.roll = this.roll * 0.7 + a * 0.4;
      if (st === 'glide') { um = 'over'; open = 1; const s2 = clamp((v - 3) / 9); P.pitch = 0.1 + s2 * 0.75; P.spine = -0.05 - s2 * 0.35; P.headP = -0.12 - s2 * 0.3; hands(0.025, 0.505, 0.1, 0.02, 0.45, 0.1); P.el.set(1, -0.2, 0.2); P.er.set(-1, -0.2, 0.2); P.fl.set(0.09 + a * 0.2, 0.07 + sin(c * 2.1) * 0.03, -0.1); P.fr.set(-0.09 + a * 0.2, 0.16 + cos(c * 1.8) * 0.03, -0.24); P.tl = 0.9; P.tr = 1.0; k = 8; }
      else { um = 'lance'; P.pitch = 1.35 + clamp(-this.vel.y / 16) * 0.72; P.spine = -0.12; P.headP = -0.75; P.hl.set(0.2, -0.42, -0.2); P.hr.set(-0.06, 0.5, 0.06); P.fl.set(0.09, 0.05 + sin(c * 9) * 0.02, -0.05); P.fr.set(-0.09, 0.09 + cos(c * 8) * 0.02, -0.12); P.tl = P.tr = 1.2; k = 7; }
    } else if (st === 'mantle') { const q = clamp(t / 0.62); P.fs = 1 - smooth(0.7, 1, q); P.pitch = lerp(0.1, 0.55, smooth(0.1, 0.5, q)) * (1 - smooth(0.75, 1, q)); const hy = lerp(0.5, -0.5, smooth(0.05, 0.75, q)); hands(0.2, hy, 0.3, 0.2, hy, 0.3); P.fl.set(0.1, lerp(0.1, 0.42, sin(q * Math.PI)), 0.1); P.fr.set(-0.1, 0.1, -0.05); k = 20; }
    else if (st === 'roll') { const q = clamp(t / 0.5); P.fs = 1; P.y = -0.5 * sin(Math.PI * clamp(q * 1.1)) - 0.05; h.pose.pitch = P.pitch = TAU * ease(q); P.spine = 0.9 * sin(Math.PI * q); P.headP = 0.6; hands(0.14, -0.35, 0.32); P.fl.set(0.1, 0.42 * sin(Math.PI * q), 0.22); P.fr.set(-0.1, 0.42 * sin(Math.PI * q), 0.2); k = 26; }
    else if (st === 'zip') { um = 'hook'; const a = this.swing.step(clamp(-rate * 0.3, -0.4, 0.4), dt), b = sin(t * 3.4) * Math.exp(-t * 0.6) * 0.5; P.fs = 1; P.pitch = -0.12 + b * 0.6 + clamp(v * 0.012, 0, 0.2); P.roll = a; hands(0.03, 0.51, 0.06, 0.03, 0.46, 0.06); P.el.set(1, -0.2, 0.2); P.er.set(-1, -0.2, 0.2); P.fl.set(0.09, 0.12, 0.14 + b * 0.2); P.fr.set(-0.09, 0.22, 0.02 + b * 0.2); P.tl = P.tr = 0.7; k = 10; }
    else if (st === 'swim' || st === 'under') {
      const s = this.stroke, a = s * TAU, fast = this.spd > 2.1 && st === 'swim', mv = smooth(0.3, 1.1, this.spd); P.fs = 1;
      const rest = new Pose(); rest.hl.set(0.42 + 0.07 * cos(a * 2), -0.24, 0.26 + 0.1 * sin(a * 2)); rest.hr.set(-0.42 - 0.07 * cos(a * 2), -0.24, 0.26 - 0.1 * sin(a * 2)); rest.fl.set(0.14, 0.14 + 0.1 * sin(a * 2), 0.12 + 0.1 * cos(a * 2)); rest.fr.set(-0.14, 0.14 - 0.1 * sin(a * 2), 0.12 - 0.1 * cos(a * 2));
      const go = new Pose();
      if (fast) { for (const i of [0, 1]) { const th = a + i * Math.PI, q = i ? go.hr : go.hl; q.set((i ? -1 : 1) * (0.17 + 0.09 * Math.max(0, -sin(th))), 0.06 + 0.46 * cos(th), 0.05 + 0.36 * sin(th)); (i ? go.er : go.el).set(i ? -0.8 : 0.8, 0.2, -0.9); } go.fl.set(0.08, 0.02, 0.1 * sin(a * 3)); go.fr.set(-0.08, 0.02, -0.1 * sin(a * 3)); go.pitch = 1.42; go.y = 0.31; go.roll = 0.22 * sin(a); go.headP = -0.5; go.headY = 0.5 * clamp(sin(a) * 2, 0, 1); }
      else { const q = s % 1, pull = smooth(0.12, 0.42, q) * (1 - smooth(0.52, 0.86, q)), kick = smooth(0.5, 0.72, q) * (1 - smooth(0.74, 0.92, q)); go.hl.set(0.07 + pull * 0.42, 0.5 - pull * 0.42, 0.06 + pull * 0.1); go.hr.set(-go.hl.x, go.hl.y, go.hl.z); go.el.set(1, 0.1, -0.4); go.er.set(-1, 0.1, -0.4); go.fl.set(0.08 + kick * 0.28, 0.02 + (pull * 0.3 + kick * 0.24), -pull * 0.12); go.fr.set(-go.fl.x, go.fl.y, go.fl.z); go.kl = go.kr = 0.12 + pull * 0.9; go.pitch = 1.24 - pull * 0.16; go.y = 0.27; go.headP = -0.72; }
      if (st === 'under') { // arms as before, legs together like a tail: long coats are made for it
        const b = a * 3, w = sin(b); go.fl.set(0.065, 0.03 + 0.05 * Math.max(0, w), 0.16 * w - 0.03); go.fr.set(-0.065, 0.03 + 0.05 * Math.max(0, -w), -0.16 * w - 0.03); go.kl = go.kr = 0.06; P.spine = 0.09 * sin(a + 0.7); go.pitch = 1.5 + this.under * 0.75 + 0.05 * sin(a); go.y = 0.1; go.headP = -0.5;
      }
      go.tl = go.tr = 1.2; rest.tl = rest.tr = 0.6; const m = st === 'under' ? 1 : mv; for (const n of ['y', 'pitch', 'roll', 'headP', 'headY', 'tl', 'tr', 'kl', 'kr'] as const) (P as any)[n] = lerp((rest as any)[n], (go as any)[n], m); for (const n of ['hl', 'hr', 'el', 'er', 'fl', 'fr'] as const) P[n].lerpVectors(rest[n], go[n], m); k = 10;
    } else if (st === 'boat') { um = 'boat'; open = 1; this.skiff.pose(P, h); k = t < 0.5 ? 12 : 22; }
    else if (st === 'sit' || st === 'ride') { const s = this.seat; P.y = (s?.h ?? 0.45) - 0.9; P.spine = 0.05 + sin(c * 1.6) * 0.012; P.headY = sin(c * 0.3) * 0.25; if (st === 'ride' && s?.legs) {
        const L = s.legs, g = s.grip ?? [0.1, -0.32, 0.3], q = this.tilt.setFromAxisAngle(UP, -this.yaw).multiply(s.obj.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromAxisAngle(UP, s.yaw)), fw = V3(0, 0, 1).applyQuaternion(q), up = V3(0, 1, 0).applyQuaternion(q), b = s.bob ?? 0, le = s.lean ?? 0, on = smooth(0, 1, t / (s.hop?.[0] ?? 0.55));
        P.y += b; P.fl.set(L[0], L[1], L[2]).applyQuaternion(q); P.fr.set(-L[0], L[1], L[2]).applyQuaternion(q); P.kl = P.kr = L[3]; P.pitch = -Math.asin(clamp(fw.y, -1, 1)) * 0.32 + le * 0.4; P.roll = -Math.asin(clamp(up.x, -1, 1)) * 0.6 + clamp(-rate * 0.05, -0.16, 0.16); P.spine = 0.05 + le * 0.55 + sin(c * 1.6) * 0.012; P.headP = -le * 0.75 + b * 0.6; P.headY = clamp(rate * 0.12, -0.45, 0.45) + sin(c * 0.3) * 0.12; hands(g[0], g[1] - b * 0.7, g[2]);
        if (s.cheer) P.hr.lerp(V3(-0.27, 0.5 + 0.04 * sin(t * 9), 0.12), s.cheer); if (on < 1) { P.fl.lerp(V3(0.12, P.y + 0.22, 0.1), 1 - on); P.fr.lerp(V3(-0.12, P.y + 0.3, -0.12), 1 - on); hands(0.2, -0.18, 0.34); } k = 16;
      } else if (st === 'ride') { P.fl.set(0.27, P.y + 0.45, 0.16); P.fr.set(-0.27, P.y + 0.45, 0.16); P.kl = P.kr = 0.9; hands(0.12, -0.34, 0.3, 0.12, -0.34, 0.3); } else if (s?.pose === 'lean') { // on the running board, by one hand
        const w = clamp(G.travel.speed), u = sin(c * 2.3); P.fl.set(0.15, 0, 0.12); P.fr.set(-0.06, 0, -0.10); P.kl = P.kr = 0.3; P.x = 0.10 + 0.03 * w; P.roll = -0.15 - 0.09 * w + u * 0.012; P.spine = 0.05 + 0.10 * w; P.headY = 0.25 + sin(c * 0.4) * 0.2; hands(lerp(0.24, 0.40, w), lerp(-0.42, -0.10, w) + u * 0.03 * w, lerp(0.10, 0.02, w)); if (s.hold && s.obj) { P.hr.copy(s.hold).applyMatrix4(s.obj.matrixWorld).applyMatrix4(h.root.matrixWorld.clone().invert()).sub(h.back.position).applyQuaternion(h.back.quaternion.clone().invert()); P.er.set(-0.9, -0.5, -0.3); } k = 9;
      } else { P.fl.set(0.1, 0.02, 0.4); P.fr.set(-0.1, 0.02, 0.38); hands(0.13, -0.4, 0.24); } if (G.leverBall && t > 0.3) { hands(0.16, -0.36, 0.26); P.hr.copy(G.leverBall).applyMatrix4(h.root.matrixWorld.clone().invert()).sub(h.back.position).applyQuaternion(h.back.quaternion.clone().invert()); P.hr.y -= 0.11; P.er.set(-0.8, -0.5, -0.5); } }
    else if (st === 'fish') { k = G.angler.pose(P, h, dt); um = G.angler.mode; } else if (st === 'finale') { const F = G.giants.finale; k = F.pose(P, h, dt); um = F.um; open = F.open; }
    else if (st === 'act') {
      const a = this.action, q = clamp(t / (a?.dur ?? 1)), w = sin(Math.PI * clamp(q)) ** 0.6; h.footW = damp(h.footW, 0, 10, dt); P.fl.set(0.11, 0, 0.02); P.fr.set(-0.11, 0, -0.02);
      switch (a?.name) {
        case 'kneel': P.y = -0.43 * w; P.pitch = 0.3 * w; P.spine = 0.3 * w; P.headP = 0.3 * w; P.fl.set(0.13, 0, 0.24 * w); P.fr.set(-0.13, 0.03 * w, -0.3 * w); P.tr = 0.9 * w; P.hr.lerp(V3(-0.08, -0.5 + 0.04 * sin(t * 9), 0.36), w); P.hl.lerp(V3(0.12, -0.46 + 0.04 * cos(t * 9), 0.36), w); break;
        case 'reach': P.hr.lerp(V3(-0.1, -0.05, 0.46), w); P.spine += 0.14 * w; P.twist = 0.2 * w; break; case 'stamp': P.hr.lerp(V3(-0.06, 0.04, 0.5), w); P.spine += 0.08 * w; P.headP = 0.05; break;
        case 'throw': { const e = q < 0.45 ? -smooth(0, 0.4, q) : lerp(-1, 1, smooth(0.45, 0.6, q)) * (1 - smooth(0.8, 1, q)); P.twist = -0.5 * -e * 0.8; P.hr.set(-0.32, 0.12 + 0.1 * e, 0.42 * e); P.spine += 0.12 * e; break; }
        case 'drink': P.hr.lerp(V3(-0.03, 0.09, 0.16), w); P.headP = -0.22 * w; break; case 'wave': P.hr.set(-0.34 + 0.1 * sin(t * 11), 0.3 * w, 0.12); break; case 'read': P.hr.lerp(V3(-0.11, -0.2, 0.28), w); P.hl.lerp(V3(0.11, -0.2, 0.28), w); P.headP = 0.42 * w; break;
      } k = 12;
    }
    I.pose(P, h, this, v, dt); if (I.fid.cur) { k = Math.max(k, I.S.um.held ? 24 : 15); if (I.S.um.held) { um = 'idle'; open = I.S.um.open; } }
    { const q = B?.pose(P, h, this, dt) ?? 0; if (q) { um = 'hand'; open = B.open; k = q; if (this.hand.kind && st !== 'plunge') P.hl.lerp(V3(...HOLD[this.hand.kind]), 0.85); } if (B?.out && st === 'sit') { P.hr.lerpVectors(V3(-0.1, -0.3, 0.27), V3(-0.025, 0.085, 0.165), B.sip); P.er.set(-0.8, -0.6, -0.2); P.headP = 0.12 - 0.3 * B.sip; P.spine = 0.16; k = 9; } }
    // what the fingers are doing
    if (st === 'swim' || st === 'under' || st === 'slide') P.gl = P.gr = 0.06; else if (st === 'air' || st === 'dive') P.gl = P.gr = 0.14; else if (st === 'mantle') P.gl = P.gr = 0.6; else if (st === 'glide' || st === 'zip') P.gl = P.gr = 1; else if (st === 'ride' || st === 'sit') { P.gl = P.gr = st === 'ride' ? 0.8 : 0.35; if (this.seat?.pose === 'lean') { P.gl = 0.1; P.gr = 1; } } else if (st === 'boat') P.gl = P.gr = 0.96; else if (st === 'act') { const n = this.action?.name; P.gr = n === 'wave' ? 0.02 : n === 'drink' ? 0.85 : n === 'throw' ? 0.6 : n === 'stamp' ? 1 : 0.35; }
    if (um !== 'back' && um !== 'boat' && um !== 'idle') P.gr = 1; if (this.hand.kind) P.gl = this.hand.kind === 'tin' || this.hand.kind === 'seed' ? 0.5 : 0.95;
    { const q = G.signs?.pose(P, h, this, um) ?? 0; if (q) k = Math.max(k, q); }
    h.stress = clamp((v - 4) / 4); h.yaw = this.yaw + (B?.spin ?? 0) + I.turn + I.S.spin; const W = U.uWind.value, ws = G.windNow ?? W.z; h.wind.set(W.x * ws * 2.6 - Math.sin(h.yaw) * 8 * I.S.gust, 5 * I.S.gust, W.y * ws * 2.6 - Math.cos(h.yaw) * 8 * I.S.gust); if (this.lift > 1 && this.airborne) h.wind.y = 6; if (st === 'finale') h.wind.copy(G.giants.finale.rush); if (this.part) { this.part(P, h, dt); k = 8; } h.update(dt, vis, k); this.eye = damp(this.eye, st === 'swim' || st === 'under' ? 1.3 : st === 'boat' ? 1.0 : st === 'sit' ? 1.15 : st === 'ride' ? this.seat?.eye ?? 1.45 : 1.45, 4, dt);
    this.mood(st, v, um); this.placeUmbrella(dt, um, open); this.skiff.after(this, dt, st === 'boat'); B?.trail(this.umb.group, dt); B?.serve(h, dt); this.hand.place(h.handL, h.root, this.yaw + I.turn, (st === 'ground' || st === 'act' || st === 'sit' || st === 'swing' || st === 'hurt' || (st === 'air' && (this.torch || (B?.drawn ?? 0) > 0))) && h.root.visible, clamp(v * 0.05, 0, 0.3));
  }
  private wears: Feeling = 'calm';
  /** What the face does by itself while walking, flying, falling and being blown about. */
  private mood(st: State, v: number, um: string) {
    if (G.talk?.active) { this.wears = 'calm'; return; } const deed = this.action?.name, f: Feeling = st === 'fish' ? G.angler.mood : st === 'finale' ? G.giants.finale.mood : G.brolly?.out ? 'tired' : st === 'hurt' || this.brace > 0.35 ? 'wince' : st === 'swing' || st === 'plunge' || (st === 'ground' && G.brolly?.drawn > 0) ? 'firm' : this.shield ? 'firm' : st === 'glide' || st === 'zip' || st === 'slide' || st === 'ride' || st === 'boat' ? 'happy' : st === 'dive' || st === 'under' || st === 'mantle' ? 'firm' : st === 'air' && this.vel.y < -8.5 ? 'surprise' : st === 'act' && (deed === 'drink' || deed === 'wave') ? 'happy' : st === 'act' && deed === 'read' ? 'curious' : st === 'ground' && v > 6.2 ? 'firm' : 'calm';
    if (f !== this.wears) { this.wears = f; this.human.feel(f); }
  }
  private umbQ = new THREE.Quaternion(); private umbP = V3(); private umbLive = false; private umbMode = ''; private umbT = 0; private tele = 0; /** What is left of the way back over the shoulder. */ private umbOff = V3();
  private placeUmbrella(dt: number, mode: string, open: number) {
    const h = this.human, root = h.root, q = new THREE.Quaternion(), p = V3(), u = this.umb.group, wq = root.quaternion;
    { const n = Math.max(1, Math.ceil(dt * 90)), q = dt / n, a = mode === 'hand' ? 900 : 260, b = mode === 'hand' ? 46 : 22; for (let i = 0; i < n; i++) { this.openV += ((open - this.open) * a - this.openV * b) * q; this.open += this.openV * q; } } this.open = clamp(this.open, 0, 1.06); this.umb.set(clamp(this.open)); let s = 1;
    if (mode === 'back') { const b = h.back; q.copy(wq).multiply(b.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, 0, 2.62))); p.copy(V3(-0.19, 0.32, -0.19)).applyQuaternion(b.quaternion).add(b.position).applyMatrix4(root.matrixWorld); }
    else if (mode === 'boat') { s = HULL; this.skiff.place(this.pos, q, p, u.scale.x, 0.98); }
    else if (mode === 'idle') this.idle.place(h, q, p);
    else {
      const o = h.handR; p.copy(o.position).applyMatrix4(root.matrixWorld); const e = new THREE.Euler();
      if (mode === 'over') { e.set(0.12 + this.human.pose.pitch * 0.3, 0, this.human.pose.roll * 0.6); q.copy(wq).multiply(new THREE.Quaternion().setFromEuler(e)); }
      else if (mode === 'rod') q.copy(wq).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - G.angler.el, G.angler.az, 0, 'YXZ')));
      else if (mode === 'hand') q.copy(wq).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - G.brolly.el, G.brolly.az, 0, 'YXZ')));
      else if (mode === 'shield') { const w = U.uWind.value, a = Math.atan2(-w.x, -w.y); q.setFromEuler(new THREE.Euler(1.02, a, 0, 'YXZ')); }
      else if (mode === 'hook') { q.copy(wq).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0))); p.y += 0.06; } else { const f = this.human.pose.pitch; q.copy(wq).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(f + 0.1, 0, 0))); }
    }
    this.umb.slide((this.tele = damp(this.tele, mode === 'boat' ? 0.5 : 0, 13, dt)) < 0.004 ? 0 : this.tele); const now = (mode === 'hand' || mode === 'idle') && open > 0.5 ? mode + '!' : mode; if (now !== this.umbMode) { if (now === 'back' && this.umbLive && u.position.distanceToSquared(p) < 4) { this.umbOff.copy(u.position).sub(p); this.umbP.copy(p); } this.umbMode = now; this.umbT = 0; if (this.umbLive) emit('umbrella', open > 0.5, mode); } this.umbT += dt;
    const a = this.umbLive ? 1 - Math.exp(-(mode === 'back' ? 16 : mode === 'hand' ? (this.umbT < 0.07 ? 45 : 400) : mode === 'idle' ? (this.umbT < 0.3 && open < 0.5 ? 14 : 70) : mode === 'rod' ? (this.umbT < 0.3 ? 16 : 300) : 34) * dt) : 1; this.umbLive = true; this.umbQ.slerp(q, a); if (this.umbP.distanceToSquared(p) > 16) this.umbP.copy(p); this.umbP.lerp(p, mode === 'back' || mode === 'boat' ? Math.max(a, 0.55) : Math.max(a, 0.6)); u.position.copy(p).lerp(this.umbP, 0.25); if (mode === 'boat' && this.umbT > 0.3) { u.position.copy(p); this.umbQ.copy(q); } if (mode === 'back') u.position.add(this.umbOff.multiplyScalar(Math.exp(-15 * dt))); u.quaternion.copy(this.umbQ); u.scale.setScalar(damp(u.scale.x, s, 14, dt));
  }
}
