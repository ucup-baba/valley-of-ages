import * as THREE from 'three';
import { G, emit } from '../core/g';
import { tx, type Tx } from '../core/i18n';
import { clamp, easeOut, lerp, smooth } from '../core/math';
import { dogDef } from '../actors/beasts';
import { Crab } from '../actors/crab';
import { Quad } from '../actors/quad';
import { EXTINGUISHER, SNUFFER, Snuffer } from '../actors/snuffer';
import { GANDER, GOOSE, RAPTOR, RAPTOR_CHIEF, Strider, gooseDef, raptorDef } from '../actors/strider';
import { SUPERVISOR, TIDIER, Tidier } from '../actors/tidier';
import { foeSkin, type FoeU } from '../render/hero';
import type { Foe } from './foes';

const sin = Math.sin, PI = Math.PI;
export type KindId = 'raptor' | 'wolf' | 'goose' | 'tidier' | 'snuffer' | 'crab';
/** One way of being unpleasant. Lengths in metres for a body of ordinary size, times in seconds. */
export interface Blow {
  id: string; /** Used from this far away. */ near: number; far: number; /** Getting ready, doing it, getting over it. */ wind: number; go: number; rest: number;
  /** The part of `go` in which it can touch; how far in front of its nose; half angle; feet higher than this are safe. */ hit?: [number, number]; reach?: number; arc?: number; top?: number;
  /** Cups of composure, and how hard it shoves. */ hurt?: number; push?: number; /** Ground covered, and height of the leap. */ dash?: number; leap?: number;
  /** Something that happens once, this far into `go`. */ at?: number; fire?: (f: Foe) => void; /** Turns round and round, going after the player. */ spin?: number; /** Vanishes and comes up behind first. */ blink?: boolean; odds?: number;
}
export interface KindDef {
  id: KindId; era: number; name: Tx; boss: Tx; hp: number; bossHp: number; s: number; bossS: number; /** Radius, height and how far the front end sticks out, for a scale of 1. */ r: number; h: number; nose: number; walk: number; run: number; turn: number; /** Distance kept while waiting for a turn. */ ring: number;
  /** Cannot be thrown in the air. */ heavy?: boolean; /** Turns light blows aside when looking at them. */ guard?: boolean; make: (boss: boolean, s: number, seed: number, u: FoeU, like?: any) => any; blows: Blow[]; bossBlows: Blow[]; pose: (f: Foe, dt: number) => void; /** How it leaves: at a run, folded up, in smoke, underground. */ exit: 'run' | 'fold' | 'smoke' | 'dig'; dust: string;
}
const skin = (u: FoeU, like?: any) => (face?: any) => Object.assign(foeSkin(u, face), { like });

// ------------------------------------------------------------------------------------------------ on two feet
const strider = (f: Foe) => { const b = f.body as Strider, g = b.goal; b.air = false; b.rate = 11; b.flap = 0; b.beat = 3.2; b.look = null; Object.assign(g, { ny: 0, crouch: 0, pitch: 0, roll: 0, twist: 0, jaw: 0, wing: 0, wlift: 0, arm: 0, tail: 0, tside: 0, crest: 0, legs: 0, tall: 0 }); return [b, g, f.t, f.q, f.side] as const; };
function raptor(f: Foe) {
  const [b, g, t, q, sd] = strider(f), c = f.clock;
  switch (f.st) {
    case 'roam': b.set(f.v < 0.3 && f.mood < 0.5 ? 'graze' : 'stand'); g.crest = 0.12; g.tside = 0.15 * sin(c * 1.3); break;
    case 'home': b.set('stand'); break;
    case 'notice': b.set('alert'); b.look = f.eye; g.crest = 1; g.tall = 0.5 * sin(PI * q); g.arm = 0.8; g.tail = 0.3; g.jaw = t > 0.16 ? 0.75 + 0.25 * sin(t * 44) : 0; break;
    case 'circle': b.set('threat'); b.look = f.eye; g.crouch = 0.24; g.crest = 0.55 + 0.2 * sin(c * 2); g.tside = 0.32 * sin(c * 2.6); g.arm = 0.25; g.jaw = Math.max(0, sin(c * 2.3) - 0.6) * 1.8; break;
    case 'close': b.set('run'); b.look = f.eye; g.crest = 0.8; g.jaw = 0.4; g.arm = 0.35; break;
    case 'wind': { const e = easeOut(q); b.look = f.eye; g.crest = 1; b.rate = 15; if (f.blow.id === 'snap') { g.np = 1.35; g.nc = 1.1; g.hp = -0.15; g.crouch = 0.4 * e; g.pitch = 0.18 * e; g.jaw = 0.9 * e; g.arm = 0.5; } else if (f.blow.id === 'sweep') { b.set('threat'); g.twist = -0.75 * e; g.tside = 0.9 * e; g.crouch = 0.5 * e; g.jaw = 0.5; } else { b.set('threat'); g.crouch = e; g.pitch = -0.32 * e; g.tail = 0.6 * e; g.arm = 0.95 * e; g.jaw = 0.55 * e; g.tside = 0.16 * sin(t * 26) * e; g.roll = 0.035 * sin(t * 60) * q; } break; }
    case 'strike': g.crest = 1; if (f.blow.id === 'snap') { b.rate = 30; g.np = 0.08; g.nc = -0.3; g.hp = -0.05; g.pitch = -0.18; g.jaw = q < 0.42 ? 1 : 0; g.tail = 0.3; } else if (f.blow.id === 'sweep') { b.set('threat'); b.rate = 20; g.twist = 0.7; g.tside = -0.8; g.crouch = 0.35; g.jaw = 0.8; g.tail = -0.05; } else { b.air = true; b.rate = 24; g.legs = 1 + smooth(0.02, 0.4, q); g.pitch = lerp(0.1, 0.8, smooth(0, 0.5, q)); g.arm = 1; g.jaw = 1; g.tail = -0.4; g.np = 0.75; g.nc = -0.4; } break;
    case 'rest': b.set('stand'); g.crouch = 0.6 * (1 - q); g.crest = 0.3; g.jaw = 0.34 + 0.12 * sin(t * 17); g.ny = 0.5 * sin(t * 21) * Math.max(0, 1 - t * 1.6); break;
    case 'hurt': b.rate = 26; g.np = 1.45; g.nc = 0.9; g.pitch = 0.45 * (1 - q); g.ny = 0.85 * sd; g.jaw = 0.9; g.tail = 0.6; g.arm = 0.9; g.twist = 0.5 * sd * (1 - q); g.crouch = 0.2; break;
    case 'air': b.air = true; b.rate = 20; g.legs = 1.3; g.pitch = 0.9; g.roll = 0.55 * sd; g.jaw = 1; g.arm = 1; g.tail = 0.9; g.crest = 1; g.ny = 0.5 * sd * sin(t * 9); break;
    case 'down': b.air = true; b.rate = 22; g.legs = 1.12; g.roll = 1.45 * sd; g.pitch = 0.1; g.jaw = 0.4; g.arm = 0.8; f.sink = 0.5 * smooth(0, 0.06, t) * (1 - smooth(0.75, 1, q)); if (q > 0.72) { b.air = false; g.roll = 0; g.crouch = 0.8; } break;
    case 'stun': b.set('stand'); g.np = 0.35; g.nc = -0.5; g.hp = -0.2; g.crouch = 0.45; g.roll = 0.17 * sin(t * 4.4); g.twist = 0.22 * sin(t * 3.1); g.ny = 0.65 * sin(t * 4.4 + 0.6); g.jaw = 0.4; g.arm = 0.45; g.tail = -0.35; break;
    case 'away': b.set('run'); g.jaw = 0.65; g.arm = 0.7; g.tail = 0.35; g.tside = 0.4 * sin(t * 15); break;
  }
}
function goose(f: Foe) {
  const [b, g, t, q, sd] = strider(f), c = f.clock;
  switch (f.st) {
    case 'roam': b.set(f.v < 0.3 && f.mood < 0.55 ? 'graze' : 'stand'); g.tside = 0.25 * Math.max(0, sin(c * 0.9) - 0.8) * 5 * sin(c * 24); break;
    case 'home': b.set('stand'); break;
    case 'notice': b.set('alert'); b.look = f.eye; g.tall = 0.6 * sin(PI * q); g.wing = smooth(0.1, 0.4, q); g.wlift = 0.5; b.flap = 0.55; b.beat = 5; g.jaw = t > 0.15 ? 0.7 + 0.3 * sin(t * 26) : 0; break;
    case 'circle': b.set('threat'); b.look = f.eye; g.wing = 0.34 + 0.1 * sin(c * 1.7); g.wlift = 0.35; g.ny = 0.22 * sin(c * 3.6); g.jaw = 0.32; break;
    case 'close': b.set('run'); b.look = f.eye; g.wing = 0.75; g.wlift = 0.5; b.flap = 0.4; b.beat = 4; g.jaw = 0.6; break;
    case 'wind': { const e = easeOut(q); b.look = f.eye; b.rate = 15; if (f.blow.id === 'peck') { g.np = 1.5; g.nc = 1.0; g.hp = -0.3; g.wing = 0.5 * e; g.wlift = 0.4; g.jaw = 0.5; } else if (f.blow.id === 'buffet') { b.set('alert'); g.tall = e; g.wing = 1; g.wlift = 1.15 * e; g.pitch = 0.5 * e; g.jaw = 0.9; } else { b.set('threat'); g.wing = e; g.wlift = 0.95 * e; g.pitch = -0.16 * e; g.crouch = 0.45 * e; g.jaw = 0.85; b.flap = 0.10; b.beat = 9; g.tside = 0.2 * sin(t * 30) * e; } break; }
    case 'strike': b.rate = 28; if (f.blow.id === 'peck') { const j = (q * 3) % 1, k = Math.max(0, sin(PI * j)) ** 0.5; g.np = lerp(1.35, -0.05, k); g.nc = lerp(0.9, 0.05, k); g.hp = lerp(-0.2, -0.1, k); g.jaw = k > 0.8 ? 0 : 0.8; g.wing = 0.45; g.wlift = 0.4; g.pitch = -0.15 * k; } else if (f.blow.id === 'buffet') { b.set('alert'); g.tall = 0.8; g.wing = 1; g.wlift = 0.3; b.flap = 0.95; b.beat = 3.4; g.pitch = 0.42; g.jaw = 1; } else { b.set('run'); g.np = 0.02; g.nc = 0.2; g.wing = 1; g.wlift = 0.4; b.flap = 0.8; b.beat = 5.2; g.jaw = 1; g.pitch = -0.08; } break;
    case 'rest': b.set('stand'); g.wing = 0.4 * (1 - q); g.wlift = 0.2; g.jaw = 0.3; g.ny = 0.4 * sin(t * 18) * Math.max(0, 1 - t * 1.5); g.crouch = 0.3 * (1 - q); break;
    case 'hurt': b.rate = 26; g.np = 1.5; g.nc = 1.2; g.pitch = 0.4 * (1 - q); g.ny = 0.9 * sd; g.jaw = 0.9; g.wing = 0.8; g.wlift = 0.7; b.flap = 0.5; b.beat = 8; g.twist = 0.5 * sd * (1 - q); break;
    case 'air': b.air = true; b.rate = 20; g.legs = 1.3; g.pitch = 0.6; g.roll = 0.5 * sd; g.jaw = 1; g.wing = 1; g.wlift = 0.3; b.flap = 1; b.beat = 7.5; g.np = 1.2; g.nc = -0.6; g.ny = 0.6 * sin(t * 12); break;
    case 'down': b.air = true; b.rate = 22; g.legs = 1.1; g.roll = 1.2 * sd; g.wing = 0.85; g.wlift = -0.15; g.jaw = 0.4; g.np = 0.2; f.sink = 0.46 * smooth(0, 0.06, t) * (1 - smooth(0.75, 1, q)); if (q > 0.72) { b.air = false; g.roll = 0; g.crouch = 0.8; } break;
    case 'stun': b.set('stand'); g.np = 0.75; g.nc = -0.9; g.hp = -0.25; g.roll = 0.18 * sin(t * 4.2); g.ny = 0.75 * sin(t * 4.2 + 0.7); g.jaw = 0.35; g.wing = 0.55; g.wlift = -0.35; g.crouch = 0.4; break;
    case 'away': b.set('run'); g.wing = 1; g.wlift = 0.4; b.flap = 0.85; b.beat = 6; g.jaw = 0.8; break;
  }
}
// ------------------------------------------------------------------------------------------------ on four
function wolf(f: Foe) {
  const b = f.body as Quad, g = b.goal, t = f.t, q = f.q, c = f.clock, sd = f.side; b.air = false; b.rate = 11; b.look = null; Object.assign(g, { ny: 0, sit: 0, lie: 0, rear: 0, tail: 0, wag: 0.12, jaw: 0, ear: 0, crouch: 0, roll: 0, hop: 0, bow: 0, paw: 0 });
  switch (f.st) {
    case 'roam': b.set(f.v < 0.3 && f.mood < 0.35 ? 'graze' : 'stand'); if (f.v < 0.1 && f.mood > 0.75) g.sit = 1; g.tail = -0.35; break;
    case 'home': b.set('stand'); g.tail = -0.3; break;
    case 'notice': b.set('alert'); b.look = f.eye; g.tail = 0.55; g.jaw = t > 0.2 ? 0.3 + 0.2 * sin(t * 30) : 0; break;
    case 'circle': g.np = -0.02; g.nc = 0; g.hp = 0.04; b.look = f.eye; g.crouch = 0.34; g.ear = 0.8; g.tail = -0.15; g.jaw = 0.22 + 0.12 * sin(c * 2.4); break;
    case 'cower': g.np = 0.2; g.nc = 0; g.hp = -0.05; b.look = f.eye; g.crouch = 0.62; g.ear = 1; g.tail = -1.0; g.jaw = 0.38 + 0.14 * sin(c * 20); break;
    case 'close': b.set('run'); b.look = f.eye; g.ear = 0.9; g.jaw = 0.4; g.tail = 0.2; break;
    case 'wind': { const e = easeOut(q); b.look = f.eye; b.rate = 15; g.ear = 1; if (f.blow.id === 'howl') { g.np = 1.3; g.nc = 0.2; g.hp = 0.95; g.jaw = 0.55 * smooth(0.25, 0.5, q); g.sit = 0; b.look = null; } else if (f.blow.id === 'nip') { g.np = 0.75; g.nc = 0.2; g.hp = -0.2; g.crouch = 0.5 * e; g.jaw = 0.8 * e; g.tail = 0.35; } else { g.np = 0.12; g.nc = 0; g.hp = 0.05; g.crouch = e; g.jaw = 0.75 * e; g.tail = 0.6 * e; g.wag = 0.6; g.roll = 0.03 * sin(t * 62) * q; } break; }
    case 'strike': b.rate = 26; g.ear = 1; if (f.blow.id === 'howl') { g.np = 1.35; g.nc = 0.2; g.hp = 1.0; g.jaw = 0.6; } else if (f.blow.id === 'nip') { g.np = 0.02; g.nc = -0.1; g.jaw = q < 0.45 ? 1 : 0; g.crouch = 0.15; g.tail = 0.4; } else { b.air = f.y > 0.04; g.rear = lerp(0.55, -0.22, smooth(0.1, 0.9, q)); g.np = 0.35; g.nc = 0; g.hp = 0; g.jaw = q < 0.72 ? 1 : 0.05; g.tail = 0.5; } break;
    case 'rest': b.set('stand'); g.crouch = 0.5 * (1 - q); g.jaw = 0.4 + 0.1 * sin(t * 16); g.ny = 0.55 * sin(t * 19) * Math.max(0, 1 - t * 1.4); break;
    case 'hurt': b.rate = 26; g.np = 1.0; g.nc = 0.2; g.hp = 0.2; g.ny = 0.9 * sd; g.jaw = 0.85; g.ear = 1; g.roll = 0.28 * sd * (1 - q); g.crouch = 0.4; g.tail = -0.6; break;
    case 'air': b.air = true; b.rate = 20; g.roll = 0.75 * sd; g.rear = 0.45; g.jaw = 1; g.ear = 1; g.np = 0.9; g.ny = 0.5 * sin(t * 11); break;
    case 'down': b.air = q < 0.7; b.rate = 22; g.roll = q < 0.7 ? 1.4 * sd : 0; g.jaw = 0.4; g.ear = 1; g.np = 0.1; f.sink = 0.42 * smooth(0, 0.06, t) * (1 - smooth(0.68, 0.95, q)); g.crouch = q > 0.7 ? 0.7 : 0; break;
    case 'stun': b.set('stand'); g.sit = 1; g.roll = 0.13 * sin(t * 4.2); g.ny = 0.7 * sin(t * 4.2 + 0.7); g.hp = -0.2; g.jaw = 0.45; g.ear = 0.7; g.tail = -0.4; break;
    case 'away': b.set('run'); g.ear = 1; g.tail = -1.1; g.jaw = 0.2; g.crouch = 0.2; break;
  }
}
// ------------------------------------------------------------------------------------------------ on nothing at all
function tidier(f: Foe, dt: number) {
  const b = f.body as Tidier, g = b.goal, t = f.t, q = f.q, c = f.clock, sd = f.side, [L, R] = b.hands; b.rate = 11; b.spin = 2; Object.assign(g, { pitch: 0, roll: 0, twist: 0, fold: 0, puff: 0, hover: 0.92 }); L.set(0.26, -0.10, 0.17); R.set(-0.27, -0.12, 0.16); b.aim.set(0, -0.15, 1); void dt;
  const at = () => { const d = f.toward(); b.aim.set(sin(d.a), clamp(d.dy / Math.max(1, d.d), -0.6, 0.6), Math.cos(d.a)); };
  switch (f.st) {
    case 'roam': b.feel('calm'); R.set(-0.16 + 0.13 * sin(c * 2.6), -0.25, 0.20 + 0.05 * Math.cos(c * 2.6)); g.pitch = 0.16; b.spin = 3; break;
    case 'home': b.feel('calm'); break;
    case 'notice': b.feel(t < 0.3 ? 'surprise' : 'stern'); g.puff = sin(PI * q); g.hover = 0.92 + 0.25 * sin(PI * q); L.set(0.30, 0.12, 0.1); R.set(-0.30, 0.12, 0.1); break;
    case 'circle': b.feel('stern'); at(); g.roll = 0.05 * sin(c * 2); L.set(0.24, -0.06, 0.22); break;
    case 'close': b.feel('firm'); at(); g.pitch = 0.2; R.set(-0.22, -0.02, 0.2); b.spin = 6; break;
    case 'wind': { const e = easeOut(q); b.feel(q > 0.4 ? 'shout' : 'firm'); at(); if (f.blow.id === 'suds' || f.blow.id === 'fan') { g.puff = e + 0.1 * sin(t * 50); L.set(0.15, -0.02, 0.26 - 0.08 * e); g.pitch = -0.12 * e; g.hover = 1.05; } else if (f.blow.id === 'twirl') { g.twist = -0.8 * e; L.set(0.30, 0.02, 0.02); R.set(-0.30, 0.02, 0.02); b.spin = 4 + 12 * q; g.hover = 0.85; } else { R.set(-0.22, 0.04, -0.06 * e); g.pitch = -0.30 * e; b.spin = 3 + 13 * q; g.hover = 0.82; } break; }
    case 'strike': b.rate = 26; b.feel('shout'); if (f.blow.id === 'suds' || f.blow.id === 'fan') { at(); const k = f.kick; g.puff = 0.3 - k * 0.5; g.pitch = -0.25 * k; L.set(0.14, -0.02, 0.32 - 0.16 * k); } else if (f.blow.id === 'twirl') { L.set(0.33, -0.02, 0.0); R.set(-0.33, -0.02, 0.0); b.spin = 16; g.pitch = 0.1; g.hover = 0.8; } else { R.set(-0.05, -0.06, 0.40); L.set(0.24, 0.05, -0.05); g.pitch = 0.5; b.spin = 16; g.hover = 0.78; } break;
    case 'rest': b.feel('worry'); g.hover = 0.8; g.pitch = 0.12; g.puff = 0.12 * sin(t * 12); L.set(0.27, -0.2, 0.06); R.set(-0.27, -0.2, 0.06); break;
    case 'hurt': b.rate = 26; b.feel('wince'); g.pitch = -0.5 * (1 - q); g.roll = 0.5 * sd * (1 - q); g.twist = 0.6 * sd * (1 - q); L.set(0.32, 0.12, 0.02); R.set(-0.32, 0.1, 0.02); break;
    case 'air': b.rate = 22; b.feel('surprise'); g.roll = sd * t * 9; g.pitch = 0.4; L.set(0.3, 0.16, 0); R.set(-0.3, 0.16, 0); break;
    case 'down': b.feel('wince'); g.fold = q < 0.7 ? 0.45 : 0.1; g.hover = q < 0.7 ? 0.4 : 0.8; g.roll = 0.35 * sd * (1 - q); break;
    case 'stun': b.feel('tired'); g.roll = 0.3 * sin(t * 4); g.pitch = 0.18 * sin(t * 3.1); g.twist = 0.35 * sin(t * 2.3); g.hover = 0.62; L.set(0.25, -0.24, 0.02); R.set(-0.25, -0.24, 0.02); b.spin = 0.3; break;
    case 'away': b.feel('tired'); g.fold = 1; g.roll = 0; b.spin = 0; break;
  }
}
// ------------------------------------------------------------------------------------------------ hooded
function snuffer(f: Foe) {
  const b = f.body as Snuffer, g = b.goal, t = f.t, q = f.q, c = f.clock, sd = f.side, p = b.grip; b.air = false; b.rate = 11; b.look = null; b.angry = 1; b.span = 0.27; Object.assign(g, { y: 0, pitch: 0, roll: 0, twist: 0, headP: 0, headY: 0, headR: 0, cover: 0, wide: 0 }); p.at.set(-0.15, -0.10, 0.17); p.dir.set(0.05, 1, 0.10);
  switch (f.st) {
    case 'roam': b.angry = 0.5; g.headP = 0.12; if (f.v < 0.1 && f.mood < 0.4) { g.pitch = 0.16; p.at.set(-0.08, 0.02, 0.24); p.dir.set(0.1, 0.55 + 0.15 * sin(c * 2.2), 0.8); } break;
    case 'home': b.angry = 0.4; break;
    case 'notice': b.look = f.eye; g.wide = sin(PI * Math.min(1, q * 1.4)); g.y = 0.05 * sin(PI * q); g.headR = 0.18 * sin(t * 18) * (1 - q); p.at.set(-0.14, 0.12, 0.16); p.dir.set(0.15, 1, -0.1); break;
    case 'circle': b.look = f.eye; g.y = -0.05; g.pitch = 0.12; g.twist = -0.25; p.at.set(-0.13, -0.04, 0.17); p.dir.set(0.32, 0.55, 0.80); break;
    case 'close': b.look = f.eye; g.pitch = 0.2; p.at.set(-0.13, 0.0, 0.16); p.dir.set(0.2, 0.35, 0.95); break;
    case 'wind': { const e = easeOut(q); b.look = f.eye; b.rate = 16; g.wide = 0.5 * e; if (f.blow.id === 'poke') { g.y = -0.07 * e; g.pitch = -0.10 * e; g.twist = -0.55 * e; p.at.set(-0.15, 0.0, lerp(0.14, -0.05, e)); p.dir.set(0.10, 0.06, 1); } else { g.pitch = -0.28 * e; g.y = 0.03 * e; p.at.set(-0.06, lerp(0, 0.22, e), lerp(0.16, 0.02, e)); p.dir.set(0.05, 0.86, lerp(0.4, -0.62, e)); b.span = 0.22; g.headP = -0.2; } break; }
    case 'strike': b.rate = 34; b.look = f.eye; if (f.blow.id === 'poke') { const k = smooth(0, 0.3, q) * (1 - smooth(0.7, 1, q)); g.pitch = 0.32 * k; g.twist = lerp(-0.4, 0.35, k); g.y = -0.08; p.at.set(-0.04, -0.02, lerp(0.02, 0.30, k)); p.dir.set(0.02, 0.02, 1); } else { const k = smooth(0, 0.34, q); g.pitch = lerp(-0.2, 0.5, k); g.y = -0.07 * k; p.at.set(-0.03, lerp(0.2, -0.08, k), lerp(0.05, 0.27, k)); p.dir.set(0, lerp(0.8, -0.22, k), lerp(-0.3, 1, k)); b.span = 0.22; b.air = f.y > 0.05; } break;
    case 'rest': g.pitch = 0.3 * (1 - q); g.headP = 0.25; g.y = -0.06; p.at.set(-0.13, -0.02, 0.18); p.dir.set(0.12, 1, 0.12); break;
    case 'hurt': b.rate = 26; b.angry = 0; g.wide = 1; g.pitch = -0.35 * (1 - q); g.roll = 0.3 * sd * (1 - q); g.twist = 0.6 * sd * (1 - q); g.headR = -0.35 * sd; p.dir.set(0.5 * sd, 1, 0.2); break;
    case 'air': b.air = true; b.rate = 20; b.angry = 0; g.wide = 1; g.pitch = -0.5; g.roll = 0.6 * sd; p.dir.set(0.9 * sd, 0.4, 0.2); break;
    case 'down': b.angry = 0; b.air = q < 0.7; g.pitch = q < 0.7 ? -0.9 : 0.3; g.roll = q < 0.7 ? 0.7 * sd : 0; g.headP = 0.2; f.sink = 0.24 * smooth(0, 0.06, t) * (1 - smooth(0.7, 1, q)); break;
    case 'stun': b.angry = 0; g.y = -0.08; g.roll = 0.16 * sin(t * 4); g.pitch = 0.12 * sin(t * 2.9); g.headR = 0.35 * sin(t * 4 + 0.7); g.headY = 0.4 * sin(t * 2.6); p.at.set(-0.12, -0.08, 0.18); p.dir.set(0.25, 1, 0.15); break;
    case 'away': b.angry = 0; g.wide = 1; g.cover = 1; g.pitch = -0.15; break;
  }
}
// ------------------------------------------------------------------------------------------------ sideways
function crab(f: Foe, dt: number) {
  const b = f.body as Crab, t = f.t, q = f.q, c = f.clock; let guard = 0, low = 0, snip = 0, slam = 0, tip = 0; b.rate = 12;
  switch (f.st) {
    case 'roam': case 'home': break;
    case 'notice': guard = smooth(0.1, 0.4, q); tip = -0.12 * sin(PI * q); snip = sin(t * 22) > 0 ? 1 : 0; break;
    case 'circle': guard = 0.8; snip = sin(c * 5) > 0.72 ? 1 : 0; break;
    case 'close': guard = 0.7; break;
    case 'wind': { const e = easeOut(q); b.rate = 16; if (f.blow.id === 'pinch') { guard = 1; low = 0.6 * e; tip = -0.14 * e; snip = sin(t * 30) > 0 ? 0.5 : 0; } else { slam = e; tip = -0.26 * e; guard = 0.4; } break; }
    case 'strike': b.rate = 34; if (f.blow.id === 'pinch') { snip = q > 0.4 ? 1 : 0; tip = 0.12; } else { slam = -1; tip = 0.26; low = 0.3; } break;
    case 'rest': low = 0.35 * (1 - q); if (f.blow?.id !== 'pinch') slam = -Math.max(0, 1 - q * 2.2); break;
    case 'hurt': guard = 0.2; tip = -0.3 * (1 - q); if (t < 0.03) b.hit = 1; break;
    case 'air': case 'down': guard = 0.1; tip = -0.7 * (1 - smooth(0.6, 1, q)); low = 0.5; break;
    case 'stun': low = 0.85; tip = -0.28 + 0.07 * sin(t * 5); snip = 1; break;
    case 'away': low = 1; guard = 0.3; snip = 0.5; break;
  }
  b.guard += (guard - b.guard) * (1 - Math.exp(-13 * dt)); b.low += (low - b.low) * (1 - Math.exp(-13 * dt)); b.snip += (snip - b.snip) * (1 - Math.exp(-30 * dt)); b.slam = slam; b.tip = tip;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const pack = (f: Foe) => { emit('foe', f.k.id, 'howl', f.pos, f.s); G.foes.rally(f); };
/** Who lives where, what they are called, and how they go about it. */
export const KINDS: Record<KindId, KindDef> = {
  raptor: {
    id: 'raptor', era: 0, name: tx('Nipper', 'Penyambar'), boss: tx('Head Nipper', 'Kepala Penyambar'), hp: 4, bossHp: 15, s: 1.35, bossS: 1.85, r: 0.30, h: 0.85, nose: 0.72, walk: 1.5, run: 6.8, turn: 9, ring: 3.7, exit: 'run', dust: '#c9a878', pose: raptor,
    make: (B, s, n, u, like) => new Strider(raptorDef(B ? RAPTOR_CHIEF : RAPTOR), s, n, skin(u, like)()),
    blows: [{ id: 'pounce', near: 2.2, far: 5.0, wind: 0.62, go: 0.46, rest: 0.95, hit: [0.3, 1], reach: 0.75, arc: 1.2, top: 1.5, hurt: 1, push: 5.5, dash: 4.6, leap: 1.0, odds: 1.4 }, { id: 'snap', near: 0, far: 2.4, wind: 0.48, go: 0.26, rest: 0.7, hit: [0.1, 0.7], reach: 0.7, arc: 0.8, top: 1.1, hurt: 1, push: 3.5, dash: 1.5 }],
    bossBlows: [{ id: 'pounce', near: 2.4, far: 6.5, wind: 0.6, go: 0.5, rest: 0.75, hit: [0.3, 1], reach: 0.9, arc: 1.2, top: 1.8, hurt: 1, push: 7, dash: 6, leap: 1.4, odds: 1.4 }, { id: 'snap', near: 0, far: 3, wind: 0.46, go: 0.28, rest: 0.6, hit: [0.1, 0.7], reach: 0.85, arc: 0.8, top: 1.4, hurt: 1, push: 4.5, dash: 2.2 }, { id: 'sweep', near: 0, far: 2.9, wind: 0.62, go: 0.42, rest: 0.95, hit: [0.1, 0.9], reach: 1.7, arc: 3.2, top: 0.75, hurt: 1, push: 7, spin: 6.283 }],
  },
  wolf: {
    id: 'wolf', era: 1, name: tx('Wolf', 'Serigala'), boss: tx('Old Grey', 'Si Kelabu Tua'), hp: 4.5, bossHp: 16, s: 1.25, bossS: 1.72, r: 0.36, h: 0.8, nose: 0.74, walk: 1.5, run: 7.2, turn: 7, ring: 4.2, exit: 'run', dust: '#ffffff', pose: wolf,
    make: (B, s, n, u, like) => new Quad(dogDef(B ? { id: 'wolf', back: '#2f3548', belly: '#c9d2e4', face: '#e8eefc', eye: '#ff9a3c', k: 1.32, rag: true } : { id: 'wolf', back: '#6f7a90', belly: '#f4f3ee', face: '#ffffff', eye: '#8fd8ff', k: 1.32, rag: true }), s, n, skin(u, like)()),
    blows: [{ id: 'lunge', near: 2.4, far: 5.4, wind: 0.62, go: 0.48, rest: 0.95, hit: [0.25, 1], reach: 0.75, arc: 1.1, top: 1.4, hurt: 1, push: 5.5, dash: 5, leap: 0.75, odds: 1.4 }, { id: 'nip', near: 0, far: 2.6, wind: 0.46, go: 0.28, rest: 0.7, hit: [0.1, 0.7], reach: 0.7, arc: 0.8, top: 1.1, hurt: 1, push: 3.5, dash: 1.6 }],
    bossBlows: [{ id: 'lunge', near: 2.6, far: 7, wind: 0.6, go: 0.55, rest: 0.75, hit: [0.25, 1], reach: 0.9, arc: 1.1, top: 1.7, hurt: 1, push: 7, dash: 6.6, leap: 1.0, odds: 1.4 }, { id: 'nip', near: 0, far: 3, wind: 0.44, go: 0.3, rest: 0.55, hit: [0.1, 0.7], reach: 0.85, arc: 0.8, top: 1.4, hurt: 1, push: 4.5, dash: 2.2 }, { id: 'howl', near: 3, far: 9, wind: 0.5, go: 1.1, rest: 0.4, at: 0.15, fire: pack, odds: 0.5 }],
  },
  goose: {
    id: 'goose', era: 2, name: tx('Goose', 'Angsa'), boss: tx('The Gander', 'Si Angsa Jantan'), hp: 3.5, bossHp: 14, s: 1.35, bossS: 1.85, r: 0.26, h: 0.95, nose: 0.44, walk: 1.0, run: 5.4, turn: 8, ring: 3.3, exit: 'run', dust: '#cfe0a8', pose: goose,
    make: (B, s, n, u, like) => new Strider(gooseDef(B ? GANDER : GOOSE), s, n, skin(u, like)()),
    blows: [{ id: 'charge', near: 1.8, far: 6, wind: 0.7, go: 0.62, rest: 1.05, hit: [0.1, 0.95], reach: 0.6, arc: 0.9, top: 1.1, hurt: 1, push: 5, dash: 4.8, odds: 1.3 }, { id: 'peck', near: 0, far: 2.1, wind: 0.5, go: 0.66, rest: 0.85, hit: [0.08, 0.95], reach: 0.6, arc: 0.7, top: 1.2, hurt: 1, push: 3, dash: 0.9 }],
    bossBlows: [{ id: 'charge', near: 2, far: 8, wind: 0.65, go: 0.75, rest: 0.8, hit: [0.1, 0.95], reach: 0.75, arc: 0.9, top: 1.3, hurt: 1, push: 7, dash: 7, odds: 1.3 }, { id: 'peck', near: 0, far: 2.6, wind: 0.46, go: 0.62, rest: 0.65, hit: [0.08, 0.95], reach: 0.75, arc: 0.7, top: 1.5, hurt: 1, push: 4, dash: 1.4 }, { id: 'buffet', near: 0, far: 4.2, wind: 0.7, go: 0.9, rest: 0.9, hit: [0.05, 0.9], reach: 2.6, arc: 0.85, top: 2.4, hurt: 1, push: 9, at: 0.02, fire: (f) => f.gale(), odds: 0.9 }],
  },
  tidier: {
    id: 'tidier', era: 3, name: tx('Tidier', 'Perapi'), boss: tx('The Supervisor', 'Sang Pengawas'), hp: 4.5, bossHp: 16, s: 1.5, bossS: 2.0, r: 0.27, h: 1.15, nose: 0.34, walk: 1.4, run: 5.0, turn: 7, ring: 4.6, exit: 'fold', dust: '#d8f4ec', pose: tidier,
    make: (B, s, n, u, like) => new Tidier(B ? SUPERVISOR : TIDIER, s, n, skin(u, like)),
    blows: [{ id: 'suds', near: 2.6, far: 9, wind: 0.75, go: 0.5, rest: 1.0, at: 0.12, fire: (f) => f.blowBubbles(1), odds: 1.2 }, { id: 'dash', near: 0, far: 4.8, wind: 0.6, go: 0.5, rest: 1.0, hit: [0.1, 0.95], reach: 0.65, arc: 0.9, top: 1.6, hurt: 1, push: 5, dash: 4.4 }],
    bossBlows: [{ id: 'fan', near: 2.6, far: 10, wind: 0.75, go: 0.6, rest: 0.8, at: 0.12, fire: (f) => f.blowBubbles(5), odds: 1.1 }, { id: 'dash', near: 0, far: 6, wind: 0.56, go: 0.55, rest: 0.75, hit: [0.1, 0.95], reach: 0.75, arc: 0.9, top: 2, hurt: 1, push: 7, dash: 6 }, { id: 'twirl', near: 0, far: 4, wind: 0.75, go: 1.5, rest: 1.1, hit: [0.05, 0.95], reach: 0.85, arc: 3.2, top: 2, hurt: 1, push: 7, spin: 22, dash: 5, odds: 0.9 }],
  },
  snuffer: {
    id: 'snuffer', era: 4, name: tx('Snuffer', 'Pemadam'), boss: tx('The Extinguisher', 'Sang Pemadam Agung'), hp: 4.5, bossHp: 16, s: 1.3, bossS: 1.95, r: 0.27, h: 1.15, nose: 0.36, walk: 1.2, run: 4.6, turn: 8, ring: 3.9, exit: 'smoke', dust: '#8f86b8', pose: snuffer,
    make: (B, s, n, u, like) => new Snuffer(B ? EXTINGUISHER : SNUFFER, s, n, skin(u, like)()),
    blows: [{ id: 'poke', near: 1.2, far: 3.6, wind: 0.66, go: 0.4, rest: 0.95, hit: [0.12, 0.62], reach: 1.25, arc: 0.42, top: 1.6, hurt: 1, push: 5, dash: 1.5, odds: 1.2 }, { id: 'bonk', near: 2.5, far: 9, wind: 0.62, go: 0.42, rest: 1.0, hit: [0.2, 0.7], reach: 0.85, arc: 0.7, top: 1.9, hurt: 1, push: 4, dash: 0.6, blink: true }],
    bossBlows: [{ id: 'poke', near: 1.2, far: 4.6, wind: 0.6, go: 0.42, rest: 0.75, hit: [0.12, 0.62], reach: 1.7, arc: 0.42, top: 2, hurt: 1, push: 7, dash: 2.4 }, { id: 'bonk', near: 2.5, far: 10, wind: 0.6, go: 0.42, rest: 0.8, hit: [0.2, 0.7], reach: 1.15, arc: 0.7, top: 2.2, hurt: 1, push: 5, dash: 0.8, blink: true, odds: 0.8 }, { id: 'slam', near: 0, far: 5.5, wind: 0.8, go: 0.55, rest: 1.1, hit: [0.25, 0.6], reach: 1.2, arc: 0.7, top: 2, hurt: 1, push: 6, dash: 0.8, leap: 0.7, at: 0.52, fire: (f) => f.shock(5.2), odds: 1.1 }],
  },
  crab: {
    id: 'crab', era: 5, name: tx('Dusk Crab', 'Kepiting Senja'), boss: tx('The Landlord', 'Tuan Tanah'), hp: 5, bossHp: 17, s: 0.62, bossS: 1.5, r: 0.86, h: 1.0, nose: 1.05, walk: 0.9, run: 3.2, turn: 4.5, ring: 3.2, heavy: true, guard: true, exit: 'dig', dust: '#d9b9a4', pose: crab,
    make: (B, s, n, u, like) => new Crab(s, n, B ? '#c23a34' : '#8c4fa0', B ? '#ffd9a0' : '#f0c8a4', true, skin(u, like)()),
    blows: [{ id: 'pinch', near: 0, far: 3.4, wind: 0.62, go: 0.36, rest: 0.95, hit: [0.15, 0.8], reach: 0.75, arc: 0.7, top: 1.2, hurt: 1, push: 4.5, dash: 2.2, odds: 1.2 }, { id: 'slam', near: 0, far: 2.6, wind: 0.8, go: 0.3, rest: 1.1, hit: [0.2, 0.8], reach: 0.9, arc: 0.8, top: 1.3, hurt: 1, push: 5.5, dash: 0.7 }],
    bossBlows: [{ id: 'pinch', near: 0, far: 4.8, wind: 0.6, go: 0.4, rest: 0.75, hit: [0.15, 0.8], reach: 1.2, arc: 0.7, top: 1.5, hurt: 1, push: 6, dash: 3 }, { id: 'slam', near: 0, far: 6, wind: 0.85, go: 0.34, rest: 1.15, hit: [0.2, 0.7], reach: 1.4, arc: 0.8, top: 1.6, hurt: 1, push: 7, dash: 0.6, at: 0.5, fire: (f) => f.shock(6), odds: 1.2 }],
  },
};
/** One kind for each age. */
export const BY_ERA: KindId[] = ['raptor', 'wolf', 'goose', 'tidier', 'snuffer', 'crab'];
/** Where the packs live: x, z, how many ordinary ones, and whether the leader is at home. */
export const PACKS: [number, number, number, boolean?][][] = [
  [[24, 26, 3], [-30, 6, 3], [34, 58, 2, true]],
  [[-8, -38, 3], [46, -34, 3], [26, 52, 2, true]],
  [[-28, 13, 2], [50, -26, 3], [18, 58, 2, true]],
  [[-24, 9, 3], [22, -52, 3], [14, 54, 2, true]],
  [[20, 28, 3], [-44, -56, 3], [48, 54, 2, true]],
  [[-37, 10, 3], [14, -58, 3], [34, 60, 2, true]],
];
void V;
