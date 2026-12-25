import { G } from '../core/g';
import { SITE } from '../world/tower/kit';

/**
 * The floor of the tower, while anybody is on it. Whoever fights, falls over or throws a shadow up there asks here first
 * what is underfoot; otherwise it is the valley, as always.
 */
export const stage = { on: false, x: SITE.x, z: SITE.z, /** As far as the railing lets anybody go. */ r: 12.7, y: SITE.y0, /** A draught across it, 0..1. */ gust: 0, /** How far from the middle a camera still has a view. */ cam: 16.4 };
/** Dry, level ground or the floor up there: whatever somebody on foot would be standing on. */
export const under = (x: number, z: number): number => { if (stage.on && (x - stage.x) ** 2 + (z - stage.z) ** 2 < 625) return stage.y; const h = G.terrain.h(x, z); return G.iceY != null && h < G.iceY ? G.iceY : h; };
/** Is this spot on the floor up there, with this much room to the railing? */
export const aboard = (x: number, z: number, room = 0) => stage.on && Math.hypot(x - stage.x, z - stage.z) < stage.r - room;
