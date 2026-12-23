import * as THREE from 'three';
import { col } from '../core/math';
import type { Renderer } from './renderer';
import { U } from './uniforms';

let stage: THREE.Scene, cloth: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** A sitter's corner: a coloured cloth and one good window, whatever the weather is doing in the valley. */
export function portrait(R: Renderer, who: THREE.Object3D[], cam: THREE.PerspectiveCamera, at: THREE.Vector3, size: number, tint: string): HTMLCanvasElement {
  if (!stage) {
    stage = new THREE.Scene(); cloth = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.ShaderMaterial({ uniforms: { uTint: { value: new THREE.Color() }, uPaint: U.uPaint }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vUv; uniform vec3 uTint; uniform sampler2D uPaint; void main(){ vec2 p = vUv * 2. - 1.; float b = texture2D(uPaint, vec2(vUv.x * .5 + vUv.y * .5, vUv.y - vUv.x) * 1.4).r - .5, r = length(p - vec2(.05, .08)); vec3 c = mix(uTint * 1.9 + .13, uTint * .75 + .012, smoothstep(.02, .40, r + b * .10)); c = mix(c, c * 1.5 + .03, smoothstep(.012, .0, abs(r + b * .02 - .19)) * .5); gl_FragColor = vec4(c * (1. + b * .12), 1.); }` })); R.show(cloth); stage.add(cloth);
  }
  cam.updateMatrixWorld(); const v = V().subVectors(cam.position, at).normalize(), side = V(0, 1, 0).cross(v).normalize(), home = who.map((o) => [o, o.parent, o.visible] as const); cloth.material.uniforms.uTint.value.copy(col(tint)); cloth.position.copy(at).addScaledVector(v, -1.5); cloth.quaternion.copy(cam.getWorldQuaternion(new THREE.Quaternion()));
  const keep = { sun: U.uSunDir.value.clone(), sc: U.uSunCol.value.clone(), sh: U.uShade.value.clone(), sky: U.uSky.value.clone(), gl: U.uGlow.value.clone(), fog: U.uFogD.value, day: U.uDay.value, k: U.uShK.value.clone(), b: U.uBubble.value.w, clip: U.uClip.value, lamps: U.uLamps.value.map((l) => l.w) };
  U.uSunDir.value.copy(v).multiplyScalar(0.85).addScaledVector(side, -0.72).add(V(0, 0.75, 0)).normalize(); U.uSunCol.value.copy(col('#fff3df')); U.uShade.value.copy(col('#a9bfd6')); U.uSky.value.copy(col('#b7d3ea')); U.uGlow.value.copy(col('#fff1cf')); U.uFogD.value = 0; U.uDay.value = 1; U.uShK.value.set(0, 0); U.uClip.value = -999; for (const l of U.uLamps.value) l.w = 0;
  for (const o of who) { stage.add(o); o.visible = true; } let c: HTMLCanvasElement;
  try { c = R.snapshot(cam, size, size, true, stage); } finally {
    for (const [o, p, s] of home) { if (p) p.add(o); else o.removeFromParent(); o.visible = s; }
    U.uSunDir.value.copy(keep.sun); U.uSunCol.value.copy(keep.sc); U.uShade.value.copy(keep.sh); U.uSky.value.copy(keep.sky); U.uGlow.value.copy(keep.gl); U.uFogD.value = keep.fog; U.uDay.value = keep.day; U.uShK.value.copy(keep.k); U.uClip.value = keep.clip; U.uLamps.value.forEach((l, i) => (l.w = keep.lamps[i]));
  }
  return c;
}
