/** Where each age keeps its giant: a flat place with room to run. `r` is how far the giant's temper reaches, `yaw` the way it lies while it sleeps (towards wherever people come from). */
export interface Arena { x: number; z: number; r: number; yaw: number }
export const ARENAS: Arena[] = [
  { x: 24, z: -60, r: 13, yaw: 0.75 },
  { x: -52, z: 72, r: 14, yaw: 2.4 },
  { x: 18, z: -78, r: 13, yaw: 0.2 },
  { x: 16, z: -76, r: 13, yaw: 0.2 },
  { x: 26, z: 74, r: 13, yaw: 3.0 },
  { x: 1, z: 82, r: 13, yaw: 2.95 },
];
