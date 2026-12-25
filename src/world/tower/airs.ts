import * as THREE from 'three';
import { G } from '../../core/g';
import { clamp, damp, lerp, smooth, TAU } from '../../core/math';
import { rng } from '../../core/rng';
import { Flyer, type Wing } from '../../actors/birds';
import { COMMON, FOG } from '../../render/glsl';
import { U } from '../../render/uniforms';
import { SITE } from './kit';

/** Water that leaves the stone and has a long way to go. Falls as far as there is lake to fall into; in the cold it hangs there. */
export class Fall {
  mesh: THREE.Mesh; private k = { value: 1 }; private acc = 0;
  constructor(public x: number, public z: number, y: number) {
    const g = new THREE.PlaneGeometry(2, 1, 10, 44); g.translate(0, -0.5, 0); const a = Math.atan2(x, z);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uK: this.k }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: COMMON + /* glsl */ `varying vec3 vW; varying vec2 vP; void main(){ float d = -position.y, w = mix(.75, 2.1, sqrt(d)) * (1. + .06 * sin(d * 30. - uTime * 5.)); vP = vec2(position.x, d * 33.); vec4 p = modelMatrix * vec4(position.x * w + .22 * sin(d * 7. - uTime * 2.1) * d, -d * 33., 2.6 * pow(d, .55) + .3 * (1. - position.x * position.x), 1.); vW = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: COMMON + FOG + /* glsl */ `uniform float uK; varying vec3 vW; varying vec2 vP; void main(){ if (vW.y < uWater || vW.y < uClip) discard; float v = vP.y; float a = texture2D(uPaint, vec2(vP.x * .21 + .1, v * .021 - uTime * .33)).r, b = texture2D(uPaint, vec2(vP.x * .44 - .3, v * .05 - uTime * .62)).b, n = a * .62 + b * .5; float e = smoothstep(1., .55, abs(vP.x) + (n - .5) * .7), thin = smoothstep(0., 14., v);
        float al = e * mix(.92, .35 + .62 * smoothstep(.38, .7, n), thin) * uK * smoothstep(-.2, .5, v) * smoothstep(0., 2.2, vW.y - uWater + 1.2); vec3 c = mix(uShade * 1.05 + vec3(.05, .10, .13), uSunCol * 1.06, .30 + .70 * smoothstep(.40, .72, n)) * vec3(.93, .99, 1.02) * uDay; gl_FragColor = vec4(fogged(c, vW), al); }` }));
    this.mesh.position.set(x, y, z); this.mesh.rotation.y = a; this.mesh.frustumCulled = false; G.r.show(this.mesh, { late: true });
  }
  /** Spray where it comes down. `on` is how much of it there is. */
  update(dt: number, on: number, at: THREE.Vector3) {
    this.k.value = on; this.mesh.visible = on > 0.01; const w = U.uWater.value, d = Math.hypot(at.x - G.r.camera.position.x, at.z - G.r.camera.position.z); if (on < 0.5 || d > 75 || (this.acc += dt) < 0.07) return; this.acc = 0; const r = Math.random;
    G.fx.add({ x: at.x + (r() - 0.5) * 3, y: w + 0.4, z: at.z + (r() - 0.5) * 3, vx: (r() - 0.5) * 1.6, vy: 0.8 + r(), vz: (r() - 0.5) * 1.6, size: 0.9 + r(), grow: 1.4, life: 1.5, kind: 0, hex: '#eef8fb', a: 0.34, drag: 0.8, g: 0.1 }); if (r() < 0.3) G.fx.add({ x: at.x + (r() - 0.5) * 2, y: w + 0.05, z: at.z + (r() - 0.5) * 2, size: 0.8, grow: 3.4, life: 1.2, kind: 7, hex: '#e8f7fb', a: 0.4 });
  }
}
/** Banks of cloud that have found something to go round. */
export class Clouds {
  mesh: THREE.Mesh; k = { value: 1 }; private near = { value: 0 };
  constructor() {
    const r = rng(505), P: number[] = [], N: number[] = [], S: number[] = [], I: number[] = [], bp = new THREE.IcosahedronGeometry(1, 2).attributes.position as THREE.BufferAttribute, B: number[] = [], T: number[] = [];
    { const at = new Map<string, number>(); for (let i = 0; i < bp.count; i++) { const v = [bp.getX(i), bp.getY(i), bp.getZ(i)], k = v.map((q) => q.toFixed(4)).join(); let n = at.get(k); if (n == null) { at.set(k, (n = B.length / 3)); B.push(...v); } T.push(n); } } // every corner of a puff only once, however many sides meet in it
    for (let c = 0; c < 9; c++) { const low = c < 5, a = (c / (low ? 5 : 4)) * TAU + r() * 0.6, R = low ? r.range(23, 30) : r.range(27, 36), y = low ? r.range(14, 23) : r.range(60, 78), n = 17 + Math.floor(r() * 6), sp = r.range(0.8, 1.2) * (low ? 1 : -0.8);
      for (let j = 0; j < n; j++) { const u = r.range(-1, 1) * (0.55 + 0.45 * r()), w = r.range(-1, 1), m = Math.min(1, Math.hypot(u, w * 0.8)), s = lerp(5.4, 2.2, m) * r.range(0.75, 1.15), ox = u * 10.5, oy = r.range(-0.8, 0.7) + (1 - m) * 2.2, oz = w * 5.2, b0 = P.length / 3; for (let i = 0; i < B.length; i += 3) { const x = B[i], yy = B[i + 1], z = B[i + 2]; P.push(x * s + ox, (yy < 0 ? yy * 0.55 : yy) * s * 0.8 + oy, z * s + oz); N.push(x, yy, z); S.push(a, R, y, sp); } for (const t of T) I.push(b0 + t); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(S, 4)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uK: this.k, uPart: this.near }, transparent: true, depthWrite: false,
      vertexShader: COMMON + /* glsl */ `attribute vec4 aAt; uniform float uPart; varying vec3 vW, vN; void main(){ float a = aAt.x + uTime * .012 * aAt.w, R = aAt.y * (1. - .42 * uPart), s = sin(a), c = cos(a); vec3 q = position * (1. + .28 * uPart) + vec3(0., sin(uTime * .21 + aAt.x * 5.) * .7, 0.); vec4 p = modelMatrix * vec4(s * R + c * q.x + s * q.z, mix(aAt.z, mix(aAt.z, 36., .3), uPart) + q.y, c * R - s * q.x + c * q.z, 1.); vN = normalize(mat3(modelMatrix) * vec3(c * normal.x + s * normal.z, normal.y, -s * normal.x + c * normal.z)); vW = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: COMMON + FOG + /* glsl */ `uniform vec3 uCloudA, uCloudB; uniform float uK; varying vec3 vW, vN; void main(){ if (vW.y < uClip) discard; vec3 V = normalize(cameraPosition - vW), N = normalize(vN); float n = texture2D(uPaint, vW.xz * .035 + vW.y * .05 + uTime * .004).r, m = texture2D(uPaint, vW.zy * .09 - uTime * .006).b, e = dot(N, V) + (n - .5) * .8 + (m - .5) * .35; float al = pow(smoothstep(-.02, .98, e), 1.7) * uK * smoothstep(3., 12., distance(cameraPosition, vW)) * .62; if (al < .01) discard;
        float l = smoothstep(-.35, .55, dot(N, uSunDir) * .55 + N.y * .5 + (n - .5) * .7); vec3 c = mix(uCloudB, uCloudA, l) * uDay; gl_FragColor = vec4(fogged(c, vW), al); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; G.r.show(this.mesh, { late: true });
  }
  /** `k` how much of them there is, `close` how tightly they have gathered. */
  set(k: number, close: number) { this.k.value = k; this.near.value = close; this.mesh.visible = k > 0.01; }
}
/** Who goes round it in each age: kind, how many, size, two colours, how far out and between which heights. */
const WHO: [Wing, number, number, string, string, number, number, number, number][] = [['ptero', 6, 1.5, '#fff', '#fff', 38, 26, 92, 8.5], ['bird', 7, 1.7, '#e9edf2', '#3c4650', 30, 30, 86, 6], ['bird', 11, 1.15, '#fbf7ee', '#7d8894', 26, 28, 84, 6], ['bird', 8, 1.3, '#ffffff', '#2b9aa0', 28, 34, 88, 6.5], ['bird', 11, 1.25, '#f6c6dc', '#8d5fa8', 26, 24, 84, 5], ['bird', 9, 1.6, '#fbeee4', '#5b4a52', 31, 24, 80, 6]];
export class Circling {
  private sets: { b: Flyer; a: number; R: number; y: number; w: number; e: number }[][] = [];
  constructor(private into: THREE.Object3D) { const r = rng(91); WHO.forEach(([k, n, s, a, b, R, lo, hi, v], e) => { this.sets.push(Array.from({ length: n }, (_, i) => { const f = new Flyer(k, s * r.range(0.85, 1.15), e * 20 + i + 3, a, b), q = R * r.range(0.86, 1.2); G.r.show(f.root, { reflect: false }); f.root.visible = false; into.add(f.root); return { b: f, a: r() * TAU, R: q, y: lerp(lo, hi, (i + r() * 0.8) / n), w: (v * r.range(0.85, 1.15)) / q, e: r() * 9 }; })); }); }
  update(dt: number, k: number) {
    this.sets.forEach((l, e) => { const g = G.eras[e].grow.value * k, on = g > 0.03; for (const q of l) { q.b.root.visible = on; if (!on) continue; q.a += q.w * dt; const R = q.R + Math.sin(G.time * 0.13 + q.e) * 4, y = q.y + Math.sin(G.time * 0.21 + q.e * 2) * 3.5, b = q.b, s = Math.sin(q.a), c = Math.cos(q.a); b.pos.set(SITE.x + s * R, y, SITE.z + c * R); b.yaw = Math.atan2(c, -s); b.roll = damp(b.roll, 0.34, 2, dt); b.pitch = Math.cos(G.time * 0.21 + q.e * 2) * 0.1; b.update(dt, clamp(0.35 + Math.sin(G.time * 0.4 + q.e * 3) * 0.6)); b.root.scale.setScalar(b.s * smooth(0.03, 0.6, g)); } });
  }
  get group() { return this.into; }
}
/** The wind from the island to the hole in the middle of the clock, drawn the way one draws wind. */
export class Updraft {
  mesh: THREE.Mesh; private k = { value: 0 }; private ends = { value: new THREE.Vector2(2, 28) }; private acc = 0; private ring = 0;
  constructor() {
    const N = 15, S = 72, P: number[] = [], A: number[] = [], I: number[] = [], r = rng(303); for (let i = 0; i < N; i++) { const at = [r() * TAU, r.range(0.7, 3.1), r.range(0.55, 1), r()]; for (let j = 0; j <= S; j++) for (const v of [-1, 1]) { P.push(v, j / S, i); A.push(...at); } for (let j = 0; j < S; j++) { const a = i * (S + 1) * 2 + j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uK: this.k, uEnds: this.ends }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: COMMON + /* glsl */ `attribute vec4 aAt; uniform vec2 uEnds; varying vec3 vW; varying vec3 vQ; vec3 at(float u){ float a = aAt.x + u * 9.5 * aAt.z - uTime * .55 * aAt.z, R = aAt.y * (1. + .25 * sin(u * 7. + aAt.x)) * mix(1.25, .86, u); return vec3(sin(a) * R, mix(uEnds.x, uEnds.y, u), cos(a) * R); }
        void main(){ float u = position.y; vec3 p = at(u), t = normalize(at(u + .01) - at(u - .01)); vec4 w = modelMatrix * vec4(p, 1.); vec3 s = normalize(cross(t, normalize(cameraPosition - w.xyz))); float head = fract(u * 1.4 * aAt.z - uTime * (.30 + .16 * aAt.w) + aAt.w * 7.), l = smoothstep(0., .1, head) * smoothstep(.55, .2, head); w.xyz += s * position.x * (.012 + .055 * l) * (1. + distance(cameraPosition, w.xyz) * .018); vQ = vec3(position.x, u, l); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: COMMON + FOG + /* glsl */ `uniform float uK; varying vec3 vW; varying vec3 vQ; void main(){ if (vW.y < uClip || vW.y < uWater) discard; float a = uK * vQ.z * (1. - vQ.x * vQ.x) * smoothstep(0., .08, vQ.y) * smoothstep(1., .9, vQ.y) * smoothstep(.4, 1.6, distance(cameraPosition, vW)); if (a < .01) discard; vec3 c = mix(vec3(1.02), uSunCol * 1.15, .45) * uDay; gl_FragColor = vec4(fogged(c, vW), a * .78); }` }));
    this.mesh.position.set(SITE.x, 0, SITE.z); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; G.r.show(this.mesh, { late: true });
  }
  /** `k` how hard it blows, from `y0` at the foot of it. */
  update(dt: number, k: number, y0: number) {
    this.k.value = damp(this.k.value, k, 3, dt); this.mesh.visible = this.k.value > 0.02; this.ends.value.set(y0 + 0.2, SITE.y0 + 0.4); if (!this.mesh.visible) return; const p = G.r.camera.position, d = Math.hypot(p.x - SITE.x, p.z - SITE.z); if (d > 90) return; const r = Math.random;
    this.acc += dt * 9 * this.k.value; while (this.acc > 1) { this.acc--; const a = r() * TAU, R = 0.8 + r() * 2.4, y = y0 + 0.3 + r() * (r() < 0.6 ? 3 : 22), leaf = r() < 0.45; G.fx.add({ x: SITE.x + Math.sin(a) * R, y, z: SITE.z + Math.cos(a) * R, vx: Math.cos(a) * 2.2, vz: -Math.sin(a) * 2.2, vy: 4 + r() * 3.5, size: leaf ? 0.09 + r() * 0.06 : 0.3 + r() * 0.4, grow: leaf ? 0 : 0.3, life: 1.6 + r(), kind: leaf ? 4 : 0, hex: leaf ? ['#c9d86a', '#f2c14e', '#fbe7b0', '#e8894a'][(r() * 4) | 0] : '#ffffff', a: leaf ? 0.95 : 0.14, drag: 0.3, wind: 0.05 }); }
    if ((this.ring -= dt) < 0) { this.ring = 1.5; G.fx.add({ x: SITE.x, y: y0 + 0.14, z: SITE.z, size: 3.6, grow: -1.7, life: 1.5, kind: 7, hex: '#fff6d8', a: 0.34 * this.k.value, wind: 0, drag: 0 }); }
  }
}
