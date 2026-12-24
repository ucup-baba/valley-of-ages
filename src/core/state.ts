import { emit } from './g';

/** Everything that is saved. Flags are plain values so that a reload can rebuild the world from them. */
export interface Save {
  v: number; started: boolean; era: number; x: number; z: number; yaw: number; inMachine: boolean;
  f: Record<string, any>; shards: number[]; seen: string[]; said: string[]; visited: number[]; causes: string[]; finds: string[];
  stats: { time: number; walked: number; flown: number; swum: number; jumps: number; trips: number; tea: number; /** Packs seen off, single foes seen off, hits landed, parries, the longest run of hits, and sit-downs with tea. */ scuffles: number; seenOff: number; hits: number; parries: number; best: number; rests: number; /** Metres on somebody else's feet. */ rode: number };
}
const KEY = 'valley-of-ages.save';
const fresh = (): Save => ({
  v: 1, started: false, era: 2, x: 3, z: 5, yaw: 0, inMachine: false,
  f: {}, shards: [], seen: [], said: [], visited: [2], causes: [], finds: [],
  stats: { time: 0, walked: 0, flown: 0, swum: 0, jumps: 0, trips: 0, tea: 0, scuffles: 0, seenOff: 0, hits: 0, parries: 0, best: 0, rests: 0, rode: 0 },
});
export let save: Save = fresh();

export function loadSave(): boolean {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (d?.v !== 1 || !d.started) return false;
    const b = fresh();
    save = { ...b, ...d, stats: { ...b.stats, ...d.stats } };
    return true;
  } catch { return false; }
}
/** In somebody else's valley: nothing that happens there is written down at home. */
let away = false; export const visiting = () => away;
/** Moves into a copy of another valley, or, without one, back into one's own. */
export function lodge(s: Save | null) { away = !!s; const b = fresh(); if (s) save = { ...b, ...s, started: true, stats: { ...b.stats, ...s.stats } }; else if (!loadSave()) save = b; }
export function resetSave() { save = fresh(); try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ } }
let dirty = false, wait = 0;
export const touch = () => { dirty = true; };
export function writeSave() {
  dirty = false; wait = 0;
  if (!save.started || away) return;
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* play on without saving */ }
}
/** Saves at most every 2 s when something changed, and every 15 s regardless (position, statistics). */
export function autosave(dt: number) { wait += dt; if ((dirty && wait > 2) || wait > 15) writeSave(); }

export const flag = (k: string) => save.f[k];
/** In somebody else's valley only the host decides, and `told` says that it has. */
export function setFlag(k: string, v: any = true, told = false) {
  if ((away && !told) || save.f[k] === v) return;
  save.f[k] = v; touch(); emit('flag', k, v);
}
export const has = (list: 'seen' | 'said' | 'causes' | 'finds', id: string) => save[list].includes(id);
export function add(list: 'seen' | 'said' | 'causes' | 'finds', id: string): boolean {
  if (save[list].includes(id)) return false;
  save[list].push(id); touch(); return true;
}
