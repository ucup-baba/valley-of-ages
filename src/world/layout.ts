/** Where everything is. Landmarks keep these positions in all six ages. x is east, z is south, metres. */
export type XZ = [number, number];
export const AT = {
  machine: [0, 0], stone: [16, -27], house: [-46, -18], lake: [-30, 54], island: [-36, 60], pinnacle: [62, -44],
  highrock: [-30, -80], plot: [36, 38], mill: [82, 4], balloon: [66, 58], jetty: [-20, 24], dig: [25.5, -23],
  pen: [-13, -55], pasture: [4, -66], log: [-74, 8], wren: [88, -26], calf: [9, -80], herd: [56, 16], gramophone: [14, 82],
} satisfies Record<string, XZ>;
export const LAKE_R = 31;

/** Walked-in paths, as control points for a Catmull-Rom curve. */
export const PATHS: XZ[][] = [
  [[0, 0], [4, -9], [9, -18], [16, -27]],
  [[0, 0], [-13, -2], [-27, -9], [-38, -15]],
  [[0, 0], [-6, 9], [-14, 17], [-20, 24]],
  [[0, 0], [12, 12], [25, 23], [36, 38]],
  [[16, -27], [9, -42], [-6, -57], [-20, -68], [-27, -76]],
  [[16, -27], [31, -31], [46, -34], [55, -38]],
  [[-46, -18], [-52, -36], [-46, -56], [-35, -71], [-30, -78]],
  [[0, 0], [21, 3], [45, 8], [66, 7], [80, 4]],
  [[36, 38], [50, 49], [66, 58]],
  [[80, 4], [87, -14], [79, -30], [66, -39]],
  [[-46, -18], [-60, -6], [-74, 8]],
  [[36, 38], [28, 58], [16, 79]],
];

export type Ring = { x: number; y: number; z: number; yaw: number };
