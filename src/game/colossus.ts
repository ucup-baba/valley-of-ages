import { G } from '../core/g';
import { tx } from '../core/i18n';
import type { Beast } from '../actors/beast';
import type { Giant } from './giants';
import type { MountDef } from './mounts';

/** A giant that has settled for friendship, as the rules of riding see it: something with a back, a head, and opinions. */
export class Colossus {
  to: unknown = null; face: unknown = null; v = 0; d: { saddle: [string, number, number] };
  constructor(public g: Giant) { this.d = { saddle: g.body.d.saddle }; }
  get pos() { return this.g.pos; } get yaw() { return this.g.yaw; } set yaw(v: number) { this.g.yaw = v; } get cols() { return this.g.cols; } get s() { return this.g.body.s as number; } get q() { return this.g.body; }
  halt() { this.g.halt(); } pose() {} set() { this.g.halt(); this.g.set('friend'); } colliders() { this.g.feel(); }
}
const made = new Map<Giant, Colossus>();
/** The giant of this name, if it is in the mood to be sat on. */
const back = (id: string) => (): Beast[] => { const g = (G.giants?.list as Giant[] | undefined)?.find((q) => q.id === id); if (!g || g.st !== 'friend' || G.giants.film) return []; let c = made.get(g); if (!c) made.set(g, (c = new Colossus(g))); return [c as unknown as Beast]; };

/** What it is like up there, giant by giant. */
export const HIGH: MountDef[] = [
  { id: 'rex', giant: true, era: 0, label: tx('Ride Old Thunder', 'Naiki Si Guntur Tua'), who: back('rex'), reach: 5.4, r: 1.05, nose: 2.4, walk: 4.4, run: 12, acc: 0.95, turn: [1.7, 1.05], vy: 7.2, g: 17, wade: 2.4, drop: 9, climb: 1.05, cam: 2.2, eye: 1.45, h: 0.32, legs: [0.44, -0.54, 0.30, 0.62], grip: [0.20, -0.36, 0.42], hop: [1.0, 1.5], back: [0, 0], lean: 0.34, bob: 0.05, up: 'kneel', big: true, voice: 'rex', blow: { dur: 1.5, at: 0.62, rest: 1 } },
  { id: 'cat', giant: true, era: 1, label: tx('Ride Frostfang', 'Naiki Taring Beku'), who: back('cat'), reach: 5.2, r: 0.95, nose: 1.9, walk: 5.2, run: 15, acc: 1.5, turn: [2.8, 1.7], vy: 9.4, g: 17, wade: 1.6, drop: 14, climb: 1.35, cam: 2.0, eye: 1.0, h: 0.13, legs: [0.52, -0.44, 0.22, 0.66], grip: [0.17, -0.20, 0.42], hop: [0.85, 1.2], back: [0, 0], lean: 0.5, bob: 0.05, up: 'kneel', big: true, voice: 'frost', blow: { dur: 1.3, at: 0.5, rest: 0.9 } },
  { id: 'wyrm', giant: true, era: 2, label: tx('Ride the Jubilee Dragon', 'Naiki Naga Yubileum'), who: back('wyrm'), reach: 5.6, r: 1.15, nose: 2.2, walk: 4.2, run: 14, acc: 0.95, turn: [1.7, 1.05], vy: 6.6, g: 17, wade: 1.9, drop: 9, climb: 1.05, cam: 2.4, eye: 1.0, h: 0.13, legs: [0.46, -0.34, 0.30, 0.62], grip: [0.16, -0.20, 0.42], hop: [1.0, 1.3], back: [0, 0], lean: 0.3, bob: 0.03, up: 'kneel', big: true, voice: 'wyrm', blow: { dur: 1.75, at: 0.6, rest: 1 } },
  { id: 'halcyon', giant: true, era: 3, label: tx('Ride Halcyon', 'Naiki Halcyon'), who: back('halcyon'), reach: 5.6, r: 1.2, nose: 1.3, walk: 3.7, run: 9.8, acc: 1.0, turn: [2.0, 1.25], vy: 7.8, g: 17, wade: 2.6, drop: 11, climb: 1.05, cam: 2.75, eye: 1.0, h: 0.13, legs: [0.17, -0.20, 0.62, 0.30], grip: [0.34, -0.30, 0.02], hop: [0.9, 0.9], back: [0, 0], lean: 0.12, bob: 0.05, up: 'hand', big: true, voice: 'halcyon', blow: { dur: 2.0, at: 0.6, rest: 1 } },
  { id: 'tide', giant: true, swims: true, era: 5, label: tx('Ride the Last Tide', 'Naiki Pasang Terakhir'), who: back('tide'), reach: 5.2, r: 0.9, nose: 1.2, walk: 5.2, run: 16, acc: 1.1, turn: [2.0, 1.35], vy: 12.8, g: 12, wade: 90, drop: 14, climb: 0.8, cam: 2.7, eye: 1.0, h: 0.13, legs: [0.50, -0.42, 0.24, 0.64], grip: [0.18, -0.20, 0.42], hop: [0.9, 1.2], back: [0, 0], lean: 0.45, bob: 0.03, up: 'kneel', big: true, voice: 'tide', blow: { dur: 1.9, at: 0.7, rest: 1 } },
];
