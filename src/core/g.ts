/**
 * The one shared context. Systems register themselves here at start-up so that modules never import each other in circles.
 * Loosely typed on purpose: every field is assigned exactly once, in main.ts.
 */
export const G: any = {
  time: 0, // seconds of play, paused in menus
  real: 0, // seconds since boot, never paused
  dt: 0,
  /** Position on the time axis: 0 Giants, 1 Winter, 2 Home, 3 City, 4 Garden, 5 Shore. Fractional while travelling. */
  s: 2,
  era: 2,
  mode: 'title', // title | play | menu | cutscene | machine
};
if (typeof window !== 'undefined') (window as any).VOA = G;
/** Whoever is nearer: with two people in the valley, an animal minds the one at its nose. */
export const who = (p: { x: number; z: number }): any => G.both?.near(p) ?? G.player;

type Fn = (...a: any[]) => void;
const subs = new Map<string, Fn[]>();
/** Listens; the result stops listening. */
export const on = (ev: string, fn: Fn) => { (subs.get(ev) ?? subs.set(ev, []).get(ev)!).push(fn); return () => { subs.set(ev, (subs.get(ev) ?? []).filter((f) => f !== fn)); }; };
export const emit = (ev: string, ...a: any[]) => { for (const f of subs.get(ev) ?? []) f(...a); };
