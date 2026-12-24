import * as THREE from 'three';
import { emit, G } from '../core/g';
import { inp } from '../core/input';
import { wrapPi } from '../core/math';
import type { Txt } from '../ui/dom';
import type { State } from './player';

type V3 = THREE.Vector3;
/** Something that can be done, somewhere, by pressing the one button. */
export interface Act {
  id: string; era: number | null; /** World position of the thing; the label sits on it. */ at: (o: V3) => V3; r: number; label: Txt; run: () => void;
  when?: () => boolean; /** Wins over nearer things. */ rank?: number; /** States in which it can be done. */ in?: State[]; /** Vertical reach. */ up?: number; /** Label height above `at`. */ lift?: number; /** The label keeps to the lower middle of the screen, out of the view; or to the corner; or somebody else shows it. */ dock?: boolean | 'corner' | 'none';
}
export const acts: Act[] = [], P = new THREE.Vector3(); const GROUND: State[] = ['ground'];
export let current: Act | null = null; export const spot = new THREE.Vector3();
export const act = (a: Act) => { acts.push(a); return a; };
export const actById = (id: string) => acts.find((a) => a.id === id);
/** Nothing can be done just now: a conversation, a cutscene, an ending. */
export let blockedBy = new Set<string>(); export const hold = (k: string, v: boolean) => { if (v) blockedBy.add(k); else blockedBy.delete(k); };
/** For tests and hints: everything within reach of being done in this age. */
export const doable = () => acts.filter((a) => (a.era == null || a.era === G.era) && (!a.when || a.when()));
export function updateActs(): void {
  const p = G.player; let best: Act | null = null, bs = 1e9; const was = current;
  if (G.mode === 'play' && !p.frozen && !p.goal && !blockedBy.size && !G.travel.open) for (const a of acts) {
    if (a.era != null && a.era !== G.era) continue; if (!(a.in ?? GROUND).includes(p.state)) continue; if (a.when && !a.when()) continue; a.at(P); const dx = P.x - p.pos.x, dz = P.z - p.pos.z, d = Math.hypot(dx, dz), r = a.r + (a === was ? 0.25 : 0); if (d > r || Math.abs(P.y - p.pos.y - 0.6) > (a.up ?? 2.6) || !G.both.may(a, P.x, P.z)) continue;
    const off = d > 0.4 ? Math.abs(wrapPi(Math.atan2(dx, dz) - p.yaw)) : 0, s = d + off * 0.7 - (a.rank ?? 0) * 3 - (a === was ? 0.35 : 0); if (s < bs) { bs = s; best = a; spot.copy(P); }
  }
  if (best !== current) { current = best; emit('prompt', best); }
  if (current && inp.take('act')) { const a = current; current = null; emit('prompt', null); emit('did', a.id); a.run(); }
}
/** Turns the player to face something, then does it. */
export function facing(x: number, z: number, then: () => void) { const p = G.player; p.frozen = true; const want = Math.atan2(x - p.pos.x, z - p.pos.z); let t = 0; turns.push((dt) => { t += dt; p.yaw += wrapPi(want - p.yaw) * Math.min(1, dt * 9); if (t > 0.28) { p.frozen = false; then(); return true; } return false; }); }
const turns: ((dt: number) => boolean)[] = []; export function updateTurns(dt: number) { for (let i = turns.length - 1; i >= 0; i--) if (turns[i](dt)) turns.splice(i, 1); }
/** Runs something after a moment of game time (so that tests and pauses behave). */
const later: { t: number; f: () => void }[] = []; export const after = (t: number, f: () => void) => { later.push({ t, f }); };
export function updateLater(dt: number) { for (let i = later.length - 1; i >= 0; i--) { later[i].t -= dt; if (later[i].t <= 0) { const f = later[i].f; later.splice(i, 1); f(); } } }
export const clearLater = () => { later.length = 0; turns.length = 0; };
