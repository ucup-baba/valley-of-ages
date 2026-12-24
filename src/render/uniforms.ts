import * as THREE from 'three';

const V3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
const C = () => ({ value: new THREE.Color() });
/** Uniform objects shared by reference between every material in the game. */
export const U = {
  uTime: { value: 0 }, uSunDir: V3(0, 1, 0), uSunCol: C(), uShade: C(), uSky: C(), uFog: C(), uGlow: C(), uFogD: { value: 0.007 },
  uWind: { value: new THREE.Vector4(0.8, 0.6, 1, 0) }, uDay: { value: 1 }, uPlayer: V3(), uWater: { value: 0 }, /** The colour of a great deal of water, and 1 while the eye is under it. */ uSea: { value: new THREE.Vector4(0.1, 0.35, 0.36, 0) }, /** … and where it is deep. */ uDeep: { value: new THREE.Color(0.05, 0.2, 0.25) },
  uPaint: { value: null as THREE.Texture }, uShS: { value: null as THREE.Texture }, uShD: { value: null as THREE.Texture },
  uShSM: { value: new THREE.Matrix4() }, uShDM: { value: new THREE.Matrix4() }, uShK: { value: new THREE.Vector2(1, 1) },
  uClip: { value: -999 }, /** Who the camera is following, and how wide a look at them the leaves have to allow. */ uPeep: { value: new THREE.Vector4(0, 0, 0, 0) }, /** Height in pixels of the picture being drawn: lines are measured against it. */ uPxH: { value: 720 }, uSnow: { value: 0 }, uBubble: { value: new THREE.Vector4(0, 0, 0, 0) },
  // ground
  uHeight: { value: null as THREE.Texture }, uMaskA: { value: null as THREE.Texture }, uMaskB: { value: null as THREE.Texture }, uMix: { value: 0 },
  uGrassA: C(), uGrassB: C(), uDirt: C(), uSand: C(), uRock: C(), uTip: C(), uSpecial: C(), uPave: { value: 0 }, uIce: { value: 0 }, uGrassAmt: { value: 1 }, uRim: { value: 1 },
  // sky
  uCloudA: C(), uCloudB: C(), uCloud: { value: 0.4 }, uStars: { value: 0 }, uSunSize: { value: 1 }, uRing: { value: new THREE.Vector2(0, 0) }, uRidge: { value: 1 },
  uLamps: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
};
export type Uniforms = typeof U;
