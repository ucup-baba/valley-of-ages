import * as THREE from 'three';
import { COMMON, FOG } from './glsl';
import { U } from './uniforms';

const N = 40, MAX = 40;
/** disc: all of it. cone: `a` half its angle, `b` where it starts. lane: `a` half its width, from the origin forwards. ring: `a` where it starts. wave: a thin ring at `a`, `b` wide. */
export type MarkKind = 'disc' | 'cone' | 'lane' | 'ring' | 'wave';
export interface Mark { kind: MarkKind; x: number; z: number; yaw: number; /** Radius or length. */ R: number; a: number; b: number; /** 0..1: how much of the warning is over. */ fill: number; /** 1 as it goes off, fading. */ hot: number; hex: THREE.Color; /** 0..1 */ k: number }
/** Warnings painted on the ground: where something is about to land, and, by how full they are, when. Follows the lie of the land. */
export class Marks {
  mesh: THREE.Mesh; list: Mark[] = []; private P = new Float32Array(MAX * 4); private S = new Float32Array(MAX * 4); private C = new Float32Array(MAX * 4); private Kd = new Float32Array(MAX * 2); private geo = new THREE.InstancedBufferGeometry(); private floor = { value: -99 };
  constructor() {
    const p: number[] = [], ix: number[] = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) p.push((i / N) * 2 - 1, 0, (j / N) * 2 - 1); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
    const g = this.geo; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); for (const [n, a, k] of [['iP', this.P, 4], ['iS', this.S, 4], ['iC', this.C, 4], ['iK', this.Kd, 2]] as const) g.setAttribute(n, new THREE.InstancedBufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U, uFloor: this.floor }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: COMMON + /* glsl */ `attribute vec4 iP, iS, iC; attribute vec2 iK; uniform sampler2D uHeight; uniform float uFloor; varying vec2 vL; varying vec3 vW; flat varying vec4 vS, vC; flat varying vec2 vK;
        void main(){ vec2 l = position.xz * 1.04; if (iK.x > 1.5 && iK.x < 2.5) l = vec2(position.x * (iS.x + .06), position.z * .54 + .5); vL = l; vS = iS; vC = iC; vK = iK; vec2 q = l * iP.w; float c = cos(iP.z), s = sin(iP.z); vec3 w = vec3(iP.x + c * q.x + s * q.y, 0., iP.y - s * q.x + c * q.y);
          w.y = max(texture2D(uHeight, (w.xz / 1.25 + 96.5) / 193.).x, uFloor) + .07; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: COMMON + FOG + /* glsl */ `varying vec2 vL; varying vec3 vW; flat varying vec4 vS, vC; flat varying vec2 vK;
        void main(){ if (uClip > -900.) discard; float kind = vK.x, R = vK.y, r = length(vL), e, f, along; vec2 L = vL; // e: metres inside the edge, f: 0..1 in the direction it fills
          if (kind < .5) { e = (1. - r) * R; f = r; along = r * R; }
          else if (kind < 1.5) { float an = abs(atan(L.x, L.y)); e = min(min((1. - r) * R, (r - vS.y) * R), (vS.x - an) * max(r, .02) * R); if (vS.x > 3.1) e = min((1. - r) * R, (r - vS.y) * R); f = (r - vS.y) / (1. - vS.y); along = r * R; }
          else if (kind < 2.5) { e = min(min(L.y, 1. - L.y) * R, (vS.x - abs(L.x)) * R); f = L.y; along = L.y * R - abs(L.x) * R * .9; }
          else if (kind < 3.5) { e = min((1. - r) * R, (r - vS.x) * R); f = (r - vS.x) / (1. - vS.x); along = r * R; }
          else { e = (vS.y - abs(r - vS.x)) * R; f = 0.; along = r * R; }
          if (e < 0.) discard; vec4 pt = texture2D(uPaint, vW.xz * .23), p2 = texture2D(uPaint, vW.xz * .71); float px = fwidth(e) + .012, fill = vS.z, hot = vS.w, k = vC.a;
          float rim = 1. - smoothstep(.07 + pt.r * .05, .13 + pt.r * .06 + px, e), halo = exp(-e * 2.6), in1 = 1. - smoothstep(fill - .012, fill + .012, f + (pt.g - .5) * .03), front = smoothstep(.05, .0, abs(f - fill)) * step(.01, fill) * step(fill, .995), hatch = smoothstep(.42, .5, abs(fract(along * .55 - uTime * 1.6) - .5)) * (1. - smoothstep(0., 2.6, e) * .6);
          float beat = .82 + .18 * sin(uTime * mix(9., 26., fill * fill)), a = (.20 + .34 * in1 + .26 * halo + .20 * hatch) * beat; a = max(a, max(rim, front * .85)); a *= .72 + .45 * p2.b; vec3 c = mix(vC.rgb, vC.rgb * 1.55 + .22, max(rim, front)); c = mix(c, vec3(1.7, 1.5, 1.15), hot * mix(.62, 1., max(rim, halo))); a = clamp(mix(a, mix(.62 - .22 * smoothstep(3., 9., R), .95, max(rim, halo)), hot), 0., 1.) * k;
          if (kind > 3.5) { float w = e / (vS.y * R); a = smoothstep(0., .5, w) * (.35 + .65 * p2.r) * k; c = mix(vC.rgb * 1.5, vec3(1.9, 1.8, 1.6), smoothstep(.55, 1., w)); }
          gl_FragColor = vec4(fogged(c * uDay, vW) * a, a * .88); }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.visible = false;
  }
  /** Sends this frame's marks off. `floor`: ice, or the surface of the water. */
  draw(floor: number) {
    const n = Math.min(MAX, this.list.length); this.floor.value = floor; this.mesh.visible = n > 0; this.geo.instanceCount = n; if (!n) return;
    for (let i = 0; i < n; i++) { const q = this.list[i], o = i * 4; this.P.set([q.x, q.z, q.yaw, q.R], o); this.S.set([q.a, q.b, q.fill, q.hot], o); this.C.set([q.hex.r, q.hex.g, q.hex.b, q.k], o); this.Kd.set([['disc', 'cone', 'lane', 'ring', 'wave'].indexOf(q.kind), q.R], i * 2); } for (const k of ['iP', 'iS', 'iC', 'iK']) this.geo.attributes[k].needsUpdate = true;
  }
}

/** A shaft of something very hot, very cold or very wet, between two points. */
export class Beam {
  mesh: THREE.Mesh; private u = { uCol: { value: new THREE.Color() }, uK: { value: 0 }, uLen: { value: 1 }, uWet: { value: 0 } };
  constructor() {
    const g = new THREE.CylinderGeometry(1, 0.62, 1, 20, 14, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...U, ...this.u }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: COMMON + 'uniform float uLen, uWet; varying vec3 vW, vN; varying vec2 vQ; void main(){ vec3 p = position; float w = 1. + .10 * sin(p.z * uLen * 2.2 - uTime * 34.) + .06 * sin(p.z * uLen * 5.1 - uTime * 51.); p.xy *= w; vQ = vec2(atan(position.x, position.y) / 6.283, p.z * uLen); vec4 q = modelMatrix * vec4(p, 1.); vW = q.xyz; vN = normalize(mat3(modelMatrix) * vec3(position.xy, 0.)); gl_Position = projectionMatrix * viewMatrix * q; }',
      fragmentShader: COMMON + FOG + `uniform vec3 uCol; uniform float uK, uLen, uWet; varying vec3 vW, vN; varying vec2 vQ; void main(){ if (uClip > -900.) discard; vec3 V = normalize(cameraPosition - vW); float f = abs(dot(normalize(vN), V)), n = texture2D(uPaint, vec2(vQ.x * 2., vQ.y * .09 - uTime * 1.9)).r * .6 + texture2D(uPaint, vec2(vQ.x * 4., vQ.y * .2 - uTime * 3.1)).g * .4;
        float core = smoothstep(.50, .85, f + (n - .5) * .5), body = smoothstep(.05, .45, f + (n - .5) * .7), ends = smoothstep(0., .5, vQ.y) * smoothstep(0., .8, uLen - vQ.y + .3), a = body * uK * ends; if (a < .01) discard; vec3 hot = uWet < 0. ? mix(vec3(1.7, .75, .16), vec3(2.2, 1.65, .72), smoothstep(.62, 1., f + (n - .5) * .7)) : mix(vec3(2.1), vec3(.92, 1.06, 1.12), uWet); vec3 c = mix(uCol, hot, core); gl_FragColor = vec4(fogged(c, vW) * a, a * mix(.55, .85, abs(uWet))); }`,
    })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 83; this.mesh.visible = false;
  }
  /** From here to there, this wide, this strong. `wet`: 1 for water rather than light, -1 for fire. */
  set(a: THREE.Vector3, b: THREE.Vector3, r: number, k: number, hex: THREE.Color, wet = 0) { const m = this.mesh, l = a.distanceTo(b); m.visible = k > 0.01 && l > 0.05; if (!m.visible) return; m.position.copy(a); m.up.set(0, 1, 0); m.lookAt(b); m.scale.set(r, r, l); this.u.uCol.value.copy(hex); this.u.uK.value = k; this.u.uLen.value = l; this.u.uWet.value = wet; }
  off() { this.mesh.visible = false; }
}

const SEG = 16, ARMS = 3, BSEG = 5, PER = SEG + ARMS * BSEG, BOLTS = 9;
interface Strike { a: THREE.Vector3; b: THREE.Vector3; t: number; life: number; w: number; hex: THREE.Color; again: number; n: number }
/** Lightning: a crooked ribbon from one place to another, redrawn every few hundredths of a second for as long as it lasts. */
export class Bolts {
  mesh: THREE.Mesh; private list: Strike[] = []; private A = new Float32Array(BOLTS * PER * 4 * 3); private D = new Float32Array(BOLTS * PER * 4 * 3); private W = new Float32Array(BOLTS * PER * 4 * 2); private C = new Float32Array(BOLTS * PER * 4 * 4); private geo = new THREE.BufferGeometry();
  constructor() {
    const g = this.geo, n = BOLTS * PER, ix = new Uint16Array(n * 6); for (let i = 0; i < n; i++) ix.set([0, 1, 2, 2, 1, 3].map((q) => q + i * 4), i * 6); for (const [k, a, s] of [['position', this.A, 3], ['aDir', this.D, 3], ['aW', this.W, 2], ['aC', this.C, 4]] as const) g.setAttribute(k, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: COMMON + 'attribute vec3 aDir; attribute vec2 aW; attribute vec4 aC; varying vec3 vW; varying float vS; varying vec4 vC; void main(){ vec3 s = normalize(cross(aDir, cameraPosition - position) + vec3(1e-5)); vec3 p = position + s * aW.x * aW.y; vS = aW.x; vC = aC; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragmentShader: COMMON + FOG + 'varying vec3 vW; varying float vS; varying vec4 vC; void main(){ if (uClip > -900.) discard; float e = 1. - abs(vS), core = smoothstep(.66, .80, e), glow = e * e * e * .9; vec3 c = mix(vC.rgb * 1.5, vec3(2.3), core); float a = max(core, glow) * vC.a; gl_FragColor = vec4(fogged(c, vW) * a, a * .5); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 84; this.mesh.visible = false;
  }
  add(a: THREE.Vector3, b: THREE.Vector3, hex = '#8fe6ff', w = 0.5, life = 0.24) { if (this.list.length >= BOLTS) this.list.shift(); this.list.push({ a: a.clone(), b: b.clone(), t: 0, life, w, hex: new THREE.Color(hex), again: 0, n: 0 }); }
  clear() { this.list.length = 0; this.mesh.visible = false; }
  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) { const s = this.list[i]; s.t += dt; s.again -= dt; if (s.t > s.life) this.list.splice(i, 1); } const L = this.list; this.mesh.visible = L.length > 0; if (!L.length) return; const p = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), R = Math.random; let v = 0;
    const seg = (a: THREE.Vector3, b: THREE.Vector3, w0: number, w1: number, h: THREE.Color, k: number) => { d.copy(b).sub(a); for (const [o, w] of [[a, w0], [b, w1]] as const) for (const s of [-1, 1]) { this.A.set([o.x, o.y, o.z], v * 3); this.D.set([d.x, d.y, d.z], v * 3); this.W.set([s, w], v * 2); this.C.set([h.r, h.g, h.b, k], v * 4); v++; } };
    for (const s of L) { const k = s.t < 0.05 ? 1 : Math.max(0, 1 - (s.t - 0.05) / (s.life - 0.05)) * (0.6 + 0.4 * R()), l = s.a.distanceTo(s.b), side = new THREE.Vector3(1, 0, 0), up = s.b.clone().sub(s.a).normalize(); side.cross(up); if (side.lengthSq() < 0.01) side.set(0, 0, 1); side.normalize(); const oth = up.clone().cross(side), pts: THREE.Vector3[] = []; for (let i = 0; i <= SEG; i++) { const t = i / SEG, j = Math.sin(Math.PI * Math.min(1, t * 1.15)) * l * 0.055; pts.push(s.a.clone().lerp(s.b, t).addScaledVector(side, (R() - 0.5) * 2 * j).addScaledVector(oth, (R() - 0.5) * 2 * j)); }
      for (let i = 0; i < SEG; i++) seg(pts[i], pts[i + 1], s.w * (0.75 + 0.25 * R()), s.w * (0.75 + 0.25 * R()), s.hex, k); for (let a = 0; a < ARMS; a++) { p.copy(pts[3 + a * 4]); const g = up.clone().addScaledVector(side, (R() - 0.5) * 2.4).addScaledVector(oth, (R() - 0.5) * 2.4).normalize().multiplyScalar(l * 0.05); for (let i = 0; i < BSEG; i++) { q.copy(p).add(g).add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(l * 0.03)); seg(p.clone(), q, s.w * 0.5 * (1 - i / BSEG), s.w * 0.5 * (1 - (i + 1) / BSEG), s.hex, k * 0.8); p.copy(q); } } }
    for (const n of ['position', 'aDir', 'aW', 'aC']) this.geo.attributes[n].needsUpdate = true; this.geo.setDrawRange(0, (v / 4) * 6);
  }
}

let soap: THREE.ShaderMaterial | null = null, round: THREE.SphereGeometry | null = null;
/** A bubble with a good deal of sea in it: 0.4 m from the middle to the outside, and an ink line round that, so that one sees it coming. */
export function bubble(): THREE.Mesh {
  round ??= new THREE.SphereGeometry(0.4, 28, 20); soap ??= new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: COMMON + 'varying vec3 vW, vN; void main(){ vec4 q = modelMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelMatrix) * normal), c = modelMatrix[3].xyz; float r = length(q.xyz - c); q.xyz += n * r * (.055 * sin(uTime * 6.5 + n.y * 4. + c.x) + .035 * sin(uTime * 9.1 + n.x * 5. + c.z)); vW = q.xyz; vN = n; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: COMMON + FOG + `varying vec3 vW, vN; void main(){ if (uClip > -900.) discard; vec3 V = normalize(cameraPosition - vW), N = normalize(vN); float f = 1. - max(dot(N, V), 0.), n = texture2D(uPaint, N.xy * .45 + uTime * .04).r;
      vec3 film = .62 + .38 * cos(6.283 * (f * 1.5 + n * .55 + N.y * .35 + vec3(.0, .33, .62))), c = mix(vec3(.30, .74, .82), film * vec3(.86, 1.05, 1.10), .55); float a = mix(.20, .78, smoothstep(.25, .85, f)); c *= mix(.85, 1.35, smoothstep(.35, .8, f));
      float ink = smoothstep(.86, .90, f); c = mix(c, vec3(.05, .20, .27), ink); a = mix(a, .95, ink); vec3 side = normalize(cross(V, vec3(0., 1., 0.))), up = cross(side, V); vec2 q = vec2(dot(N, side), dot(N, up)); float hi = 1. - smoothstep(.13, .16, length((q - vec2(-.40, .46)) * mat2(.8, .6, -.6, .8) * vec2(1.7, .9))), lo = 1. - smoothstep(.05, .07, length(q - vec2(.42, -.44))); hi = max(hi, lo * .8); c = mix(c, vec3(1.7), hi); a = max(a, hi); gl_FragColor = vec4(fogged(c * uDay, vW) * a, a * .92); }` });
  const m = new THREE.Mesh(round, soap); m.renderOrder = 82; m.frustumCulled = false; return m;
}
