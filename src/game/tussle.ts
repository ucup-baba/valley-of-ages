import { clamp } from '../core/math';
import type { Catch } from '../text/fishing';

/** How hard the reel pulls, and how quickly the water takes the speed out of everything. */
const PULL = 1.75, DRAG = 2.5;
/** Seconds the fish may spend at the top of the bar before the line goes, and at the bottom before it is in among the stones. */
export const SNAP = 0.85, SLIP = 1.05, EDGE = 0.075;
/**
 * The argument at the end of the line, without any of the pictures. The fish has to be kept in the middle of an upright bar:
 * reeling in lifts it, letting go lets it sink, and it has ideas of its own.
 */
export class Tussle {
  /** Where the fish is: 0 at the bottom of the bar, 1 at the top. */ y = 0.4; v = 0; /** How much of it is won, 0 to 1. */ won = 0.16; /** Seconds spent at either end. */ high = 0; low = 0;
  t = 0; /** Where it wants to go, -1 to 1, and which way it is swimming to the side. */ push = 0; side = 0; /** Seconds until it jumps, once it has made up its mind to. */ warn = 0; leaping = 0; /** It has been in the middle ever since it first got there. */ clean = true; zone: number;
  private want = 0; private next = 0.7; private turn = 1; private hop: number; private been = false;
  constructor(public c: Catch, /** 1 as it comes; less after somebody has had bad luck. */ public hard = 1, private rand: () => number = Math.random) { this.zone = c.zone * (1 + 0.55 * (1 - hard)); this.hop = c.leap ? c.leap * (0.7 + 0.4 * rand()) : 1e9; if (rand() < 0.5) this.turn = -1; }
  get inside() { return Math.abs(this.y - 0.5) <= this.zone; }
  /** How badly the line is being treated, 0 to 1, and how near it is to being lost at the bottom. */ get strain() { return clamp(this.high / SNAP); } get slack() { return clamp(this.low / SLIP); }
  step(dt: number, hold: boolean): '' | 'won' | 'snap' | 'slip' {
    const { c, hard } = this; this.t += dt; this.next -= dt; this.hop -= dt;
    if (this.next <= 0) { this.next = c.every[0] + (c.every[1] - c.every[0]) * this.rand(); this.turn = this.rand() < 0.78 ? -this.turn : this.turn; this.want = this.turn * (0.45 + 0.55 * this.rand()); const w = this.rand(); if (w < 0.12) this.want *= 0.1; else if (w > 0.74 && this.t > 1) this.v += this.turn * 0.3 * c.push * hard; /* a lunge */ this.side = clamp(this.side * 0.3 + (this.rand() * 2 - 1) * 1.1, -1, 1); }
    if (this.hop <= 0 && c.leap) { this.hop = c.leap * (0.75 + 0.6 * this.rand()); this.warn = 0.55; } // it gathers itself first, which gives one time to let go
    if (this.warn > 0) { this.warn -= dt; if (this.warn <= 0) { this.v += 0.62; this.leaping = 0.7; } } this.leaping -= dt;
    const ease = Math.min(1, this.t / 1.6); this.push += (this.want - this.push) * (1 - Math.exp(-5.5 * dt)); const heavy = c.heavy, up = 1 / heavy, down = 0.86 + 0.14 * heavy;
    const a = PULL * ((hold ? up : -down) + (this.push * c.push * 1.3 - c.dive * 0.3) * hard * ease); this.v = (this.v + a * dt) * Math.exp(-DRAG * dt); this.y += this.v * dt;
    if (this.y > 1) { this.y = 1; this.v = Math.min(0, -this.v * 0.2); } if (this.y < 0) { this.y = 0; this.v = Math.max(0, -this.v * 0.2); }
    const into = this.inside; if (into) this.been = true; else if (this.been) this.clean = false; this.won = clamp(this.won + (into ? dt / c.need : this.t > 1.2 ? (-0.42 * dt) / c.need : 0));
    this.high = this.y > 1 - EDGE ? this.high + dt * (hold ? 1 : 0.45) : Math.max(0, this.high - dt * 1.6); this.low = this.y < EDGE ? this.low + dt : Math.max(0, this.low - dt * 1.6);
    if (c.giant && this.t > 3.2) this.high += dt * 0.55; // nobody has a line for this
    return this.high >= SNAP ? 'snap' : this.low >= SLIP ? 'slip' : this.won >= 1 ? 'won' : '';
  }
}
