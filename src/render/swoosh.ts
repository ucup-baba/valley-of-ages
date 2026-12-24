import * as THREE from 'three';
import { U } from './uniforms';
import { COMMON } from './glsl';

type V3 = THREE.Vector3; const N = 96;
interface Rib { a: V3; b: V3; t: number; k: number; run: number; c: THREE.Color }
/** The painted arc that a fast umbrella leaves in the air: a crescent with a white-hot rim and a brushed tail. */
export class Swoosh {
  mesh: THREE.Mesh; /** Seconds a stroke stays in the air. */ life = 0.2; private list: Rib[] = []; private run = 0; private pos = new Float32Array(N * 6); private s = new Float32Array(N * 8); private col = new Float32Array(N * 6); private idx = new Uint16Array(N * 6); private geo = new THREE.BufferGeometry();
  constructor() {
    for (const [n, a, k] of [['position', this.pos, 3], ['aS', this.s, 4], ['aC', this.col, 3]] as const) this.geo.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage)); this.geo.setIndex(new THREE.BufferAttribute(this.idx, 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: COMMON + 'attribute vec4 aS; attribute vec3 aC; varying vec4 vS; varying vec3 vC; void main(){ vS = aS; vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: COMMON + /* glsl */ `varying vec4 vS; varying vec3 vC;
      void main(){ if (uClip > -900.) discard; float u = vS.x, v = vS.y, px = fwidth(v) * 1.4 + .004, inner = mix(.12, .97, pow(sat(u), .62));
        float e = smoothstep(inner - px, inner + px + .03 * u, v) * smoothstep(1., 1. - px * 2., v), n = texture2D(uPaint, vec2(vS.z * .45, v * 1.15 + .3)).r * .65 + texture2D(uPaint, vec2(vS.z * .9 + .4, v * 2.7)).g * .35;
        e *= smoothstep(-.02, .10, n - .12 - u * .62 * (1. - v * .35)); float hot = smoothstep(.80, .86, v - u * .12) * (1. - u * .8), a = e * vS.w; if (a < .02) discard;
        vec3 c = mix(vC * mix(.72, 1.18, smoothstep(inner, 1., v)), vec3(1.75), max(hot, smoothstep(.62, .75, n) * .35 * (1. - u))); gl_FragColor = vec4(c * a, a * .72); }`,
    });
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 81; this.mesh.visible = false;
  }
  private p0 = new THREE.Vector3(); private q0 = new THREE.Quaternion(); /** The brush is where the umbrella was a moment ago, and not somewhere else entirely. */ live = false;
  /** Paints along with an umbrella, as far out as `len`, as strongly as `k`. Without a colour the brush only keeps up. */
  follow(u: THREE.Object3D, dt: number, len = 1, k = 0, c: THREE.Color | null = null) {
    const ang = this.q0.angleTo(u.quaternion); if (c && k > 0 && this.live && dt > 0 && ang > 0.004) { const n = Math.min(14, Math.max(1, Math.ceil(ang / 0.09))), q = new THREE.Quaternion(), p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 1; i <= n; i++) { const w = i / n; q.slerpQuaternions(this.q0, u.quaternion, w); p.lerpVectors(this.p0, u.position, w); a.set(0, 0.3, 0).applyQuaternion(q).add(p); b.set(0, 1.07 * len, 0).applyQuaternion(q).add(p); this.add(a, b, dt * (1 - w), k, c); } }
    this.p0.copy(u.position); this.q0.copy(u.quaternion); this.live = true;
  }
  /** Lifts the brush. */
  cut() { this.run++; }
  /** One more point of the stroke: near end, far end, how old it is already, how strong. */
  add(a: V3, b: V3, age: number, k: number, c: THREE.Color) { this.list.unshift({ a: a.clone(), b: b.clone(), t: age, k, run: this.run, c }); if (this.list.length > N) this.list.length = N; }
  update(dt: number) {
    const L = this.list; for (const q of L) q.t += dt; while (L.length && L[L.length - 1].t > this.life) L.pop(); let n = 0, along = 0;
    for (let i = 0; i < L.length; i++) { const q = L[i], u = q.t / this.life, o = i * 6, w = i * 8; if (i) along += q.b.distanceTo(L[i - 1].b); this.pos.set([q.a.x, q.a.y, q.a.z, q.b.x, q.b.y, q.b.z], o); this.s.set([u, 0, along, q.k, u, 1, along, q.k], w); this.col.set([q.c.r, q.c.g, q.c.b, q.c.r, q.c.g, q.c.b], o); if (i && L[i - 1].run === q.run) { const j = i * 2; this.idx.set([j - 2, j - 1, j + 1, j - 2, j + 1, j], n); n += 6; } }
    this.mesh.visible = n > 0; this.geo.setDrawRange(0, n); for (const k of ['position', 'aS', 'aC']) this.geo.attributes[k].needsUpdate = true; this.geo.index.needsUpdate = true;
  }
  clear() { this.list.length = 0; }
}
