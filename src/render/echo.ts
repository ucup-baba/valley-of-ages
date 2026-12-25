import * as THREE from 'three';
import { G } from '../core/g';
import type { Rng } from '../core/rng';
import { Geo } from '../world/geo';
import { COMMON, FOG, VERT, WIND } from './glsl';
import { U } from './uniforms';

/** Gold leaf, one atom thick: what is left of a thing when it has already happened. */
const gilt = (hero: boolean, uK: { value: number }) => new THREE.ShaderMaterial({ defines: hero ? { HERO: 1 } : {}, uniforms: { ...U, uK, uHue: { value: new THREE.Color('#ffc44a') } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: COMMON + WIND + VERT, fragmentShader: COMMON + FOG + /* glsl */ `
varying vec3 vW; varying vec3 vN; uniform float uK; uniform vec3 uHue;
void main(){ if (vW.y < uClip) discard; vec3 V = normalize(cameraPosition - vW); float e = 1. - abs(dot(normalize(vN), V)), rim = smoothstep(.30, .92, e), line = smoothstep(.0, .5, abs(fract(vW.y * 2.2 - uTime * 1.4) - .5)), a = (.10 + .62 * rim) * (.72 + .28 * line) * uK; vec3 c = mix(uHue, vec3(1.5, 1.32, .92), rim * .7) * 1.25; gl_FragColor = vec4(fogged(c, vW) * a, a * .62); }` });
let leaf: THREE.ShaderMaterial;
/** Something drawn with the same pen as everything else, of which only that is left. */
export function gilded(fn: (g: Geo) => void, r: Rng): THREE.Group { const g = new Geo(), gr = new THREE.Group(); g.r = r; g.wob = 0; fn(g); leaf ??= gilt(false, { value: 1.25 }); for (const b of [g.S, g.F, g.T]) if (b.ni) { const m = new THREE.Mesh(b.geometry(false), leaf); m.renderOrder = 18; m.userData.later = true; gr.add(m); } G.r.show(gr, { late: true }); return gr; }

/** Bones that somebody else has already been in. */
class Then extends THREE.Skeleton { from: Float32Array | null = null; update() { if (this.from) this.boneMatrices.set(this.from); if (this.boneTexture) this.boneTexture.needsUpdate = true; } }
/**
 * Somebody, a little while ago. Keeps the last two seconds of a body's bones and shows them again, later, in gold:
 * there is nothing to animate, since it has all been done once.
 */
export class Echo {
  mesh: THREE.SkinnedMesh; /** How long ago, and how plainly to be seen. */ late = 1.3; k = 0; private bones: Then; private tape: Float32Array[] = []; private when: Float64Array; private i = 0; private t = 0; private uK = { value: 0 };
  constructor(private of: THREE.SkinnedMesh, n = 132) {
    const s = of.skeleton; this.bones = new Then(s.bones, s.boneInverses); this.when = new Float64Array(n).fill(-1); for (let i = 0; i < n; i++) this.tape.push(new Float32Array(s.bones.length * 16));
    const m = (this.mesh = new THREE.SkinnedMesh(of.geometry, gilt(true, this.uK))); m.bindMode = THREE.DetachedBindMode; m.bind(this.bones, new THREE.Matrix4()); m.frustumCulled = false; m.boundingSphere = of.boundingSphere; m.visible = false; m.renderOrder = 18; m.userData.later = true; G.r.show(m, { late: true }); G.r.scene.add(m);
  }
  /** Whatever it did before is forgotten. */
  reset() { this.when.fill(-1); this.k = 0; this.mesh.visible = false; }
  /** Once a frame, after the body has taken up its pose. */
  update(dt: number) {
    this.t += dt; const s = this.of.skeleton, n = this.tape.length, root = this.of.parent!; root.updateMatrixWorld(true); s.update(); this.tape[this.i].set(s.boneMatrices.subarray(0, s.bones.length * 16)); /* the card likes its tables larger than they need to be */ this.when[this.i] = this.t; this.i = (this.i + 1) % n; this.uK.value = this.k; this.mesh.visible = false; if (this.k < 0.01) return;
    const at = this.t - this.late; let b = -1, d = 0.12; for (let j = 0; j < n; j++) { const e = Math.abs(this.when[j] - at); if (this.when[j] >= 0 && e < d) { d = e; b = j; } } if (b < 0) return; this.bones.from = this.tape[b]; this.mesh.visible = true;
  }
  /** Where one of its bones was at that time: for sparks. */
  at(i: number, o: THREE.Vector3): boolean { const f = this.bones.from; if (!this.mesh.visible || !f) return false; const m = MM.fromArray(f, i * 16).multiply(MI.copy(this.bones.boneInverses[i]).invert()); o.setFromMatrixPosition(m); return true; }
}
const MM = new THREE.Matrix4(), MI = new THREE.Matrix4();
