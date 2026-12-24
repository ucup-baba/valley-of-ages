import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, col, lerp } from '../core/math';
import { rng } from '../core/rng';
import { U } from './uniforms';
import { COMMON, FOG, SHADOW } from './glsl';

export interface Puff { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; size?: number; grow?: number; life?: number; hex?: string; a?: number; kind?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14; drag?: number; g?: number; spin?: number; wind?: number }
interface Live { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; gr: number; t: number; life: number; r: number; g: number; b: number; a: number; kind: number; drag: number; gy: number; rot: number; spin: number; seed: number; wind: number }
const MAX = 1100;

/** Everything airy: 0 painted puffs, 1 flames, 2 sparks and glows, 3 water drops, 4 petals and leaves, 5 the star where something hits, 6 a ring, 7 a ring lying on the ground, 8 a streak along the way it flies, 9 a ring across it, 10 breath on a cold day, 11 a bubble on its way up, 12 a strand of water, head first, 13 a good fat drop of it, 14 a clod of something. */
export class Particles {
  mesh: THREE.Mesh; private live: Live[] = []; private A = new Float32Array(MAX * 4); private B = new Float32Array(MAX * 4); private C = new Float32Array(MAX * 4); private r = rng(77); private geo: THREE.InstancedBufferGeometry; limit = MAX;
  constructor() {
    const g = (this.geo = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [n, a] of [['iA', this.A], ['iB', this.B], ['iC', this.C]] as const) { const at = new THREE.InstancedBufferAttribute(a, 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at); }
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U }, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: COMMON + /* glsl */ `attribute vec4 iA, iB, iC; uniform sampler2D uHeight; varying vec2 vQ; varying vec4 vB; varying vec4 vC2; varying vec3 vW; varying vec2 vR; varying float vG; float lie(vec2 p){ return texture2D(uHeight, (p / 1.25 + 96.5) / 193.).x; }
      void main(){ vQ = position.xy; vB = iB; vC2 = iC; float a = iC.y; vec2 r = vec2(cos(a), sin(a)); vR = r; vec2 q = iC.x > .5 && iC.x < 1.5 ? position.xy * vec2(1., 1.5) + vec2(0., .5) : vec2(position.x * r.x - position.y * r.y, position.x * r.y + position.y * r.x);
        if (iC.x > 3.5 && iC.x < 4.5) q.x *= abs(cos(uTime * 3. + iC.w * 20.)) * .8 + .2;
        vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 W = iA.xyz + (iC.x > 10.5 && iC.x < 11.5 ? vec3(sin(uTime * 6. + iC.w * 40.), 0., cos(uTime * 5. + iC.w * 31.)) * .022 : vec3(0.)) + (iC.x > 6.5 && iC.x < 7.5 ? vec3(q.x, 0., q.y) : X * q.x + Y * q.y) * iA.w;
        if (iC.x > 8.5 && iC.x < 9.5) { vec3 D = vec3(sin(a) * cos(iC.w), sin(iC.w), cos(a) * cos(iC.w)), S = normalize(cross(D, vec3(.02, 1., .01))), T = cross(S, D); W = iA.xyz + (S * position.x + T * position.y) * iA.w; }
        else if ((iC.x > 7.5 && iC.x < 9.5) || (iC.x > 11.5 && iC.x < 13.5)) { vec3 D = vec3(sin(a) * cos(iC.w), sin(iC.w), cos(a) * cos(iC.w)), S = normalize(cross(D, normalize(cameraPosition - iA.xyz)) + 1e-5); W = iA.xyz + (D * position.y + S * position.x * (iC.x > 12.5 ? .50 : iC.x > 11.5 ? .23 : .085)) * iA.w; } vW = W; vG = iC.x < .5 && iA.y > lie(iA.xz) - .4 ? (W.y - lie(W.xz)) / max(iA.w * .5, .05) : 1.; gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.); }`,
      fragmentShader: COMMON + SHADOW + FOG + /* glsl */ `varying vec2 vQ; varying vec4 vB; varying vec4 vC2; varying vec3 vW; varying vec2 vR; varying float vG;
      void main(){ if (uClip > -900.) discard; float k = vC2.x, r = length(vQ), age = vC2.z; vec3 c = vB.rgb; float a = vB.a;
        if (k > 13.5) { float n = texture2D(uPaint, vQ * .21 + vC2.w * 5.).r, e = 1. - r - (n - .30) * .75; if (e < 0.) discard; vec2 up = vec2(vQ.x * vR.x - vQ.y * vR.y, vQ.x * vR.y + vQ.y * vR.x); c *= mix(uShade * .85, uSunCol * 1.12, smoothstep(-.02, .06, up.y + (n - .5) * .8)) * uDay; c = mix(c * .42, c, smoothstep(.06, .11, e)); c = fogged(c, vW); a *= step(.02, a); gl_FragColor = vec4(c * a, a); return; }
        if (k > 12.5) { float t = max(0., (vQ.y - .15) / .85), w = mix(.02, .94, smoothstep(-1., .30, vQ.y)) * sqrt(max(0., 1. - t * t)), e = w - abs(vQ.x) + (texture2D(uPaint, vQ * .2 + vC2.w * 3.).g - .5) * .16; a *= smoothstep(.0, .06, e); if (a < .01) discard; vec3 lt = mix(uSunCol, vec3(1.), .62); float body = smoothstep(.10, .18, e), hi = smoothstep(.16, .09, length((vQ - vec2(-.30, .36)) * vec2(1., .55))); c = mix(c * mix(uShade, vec3(.55, .80, .86), .6) * .82, mix(c, vec3(1.), .25) * lt * 1.04, body * smoothstep(-.55, .25, -vQ.x + vQ.y * .5 + .25)); c = mix(c, vec3(1.35), hi) * uDay; c = fogged(c, vW); gl_FragColor = vec4(c * a, a * .94); return; }
        if (k > 11.5) { float t = max(0., (vQ.y - .35) / .65), w = mix(.10, .95, smoothstep(-1., .4, vQ.y)) * sqrt(max(0., 1. - t * t)), e = w - abs(vQ.x); a *= smoothstep(.0, .12, e); if (a < .01) discard; c = mix(c * mix(uShade, uSunCol, .3), vec3(1.02, 1.05, 1.06) * uSunCol, smoothstep(.12, .42, e + vQ.x * .25)) * uDay; gl_FragColor = vec4(c * a, a); return; }
        if (k > 10.5) { float rim = smoothstep(1., .90, r) * smoothstep(.55, .92, r), hi = smoothstep(.30, .16, distance(vQ, vec2(-.38, .42))) + .55 * smoothstep(.20, .08, distance(vQ, vec2(.42, -.40))); a *= max(max(rim * .75, hi), .10 * smoothstep(1., .9, r)); if (a < .01) discard; c = mix(c, uSunCol * 1.25, .4 + .6 * sat(hi)) * uDay; gl_FragColor = vec4(c * a, a * .8); return; }
        if (k > 9.5) { float n = texture2D(uPaint, vQ * .14 + vC2.y).r; a *= smoothstep(1., .05, r + (n - .5) * .7); a *= smoothstep(.5, 1.3, distance(cameraPosition, vW)); if (a < .004) discard; c *= mix(uShade, uSunCol, .7) * uDay * 1.1; gl_FragColor = vec4(c * a, a); return; }
        if (k < .5) { a *= smoothstep(.5, 2., distance(cameraPosition, vW)) * smoothstep(-.05, 1., vG); float n = texture2D(uPaint, vQ * .16 + vC2.w * 7.3).r * .6 + texture2D(uPaint, vQ * .37 + vC2.w * 3.1).g * .4; float e = 1. - r - (n - .45) * .75 * (.6 + age); a *= smoothstep(.0, .22, e); if (a < .01) discard; vec2 up = vec2(vQ.x * vR.x - vQ.y * vR.y, vQ.x * vR.y + vQ.y * vR.x); float l = smoothstep(-.35, .3, up.y * .6 + (n - .5) * 1.3 + dot(normalize(uSunDir.xz + 1e-3), vec2(viewMatrix[0][0], viewMatrix[2][0])) * up.x * .5); c *= mix(uShade * .95, uSunCol * 1.1, l) * uDay; c = fogged(c, vW); }
        else if (k < 1.5) { float t = sat(vQ.y * .5 + .5), n = texture2D(uPaint, vec2(vQ.x * .13 + vC2.w, vQ.y * .1 - uTime * .55 + vC2.w * 3.)).r, n2 = texture2D(uPaint, vec2(vQ.x * .31 - vC2.w * 5., vQ.y * .2 - uTime * .9)).g, w = 1.5 * pow(t, .42) * pow(1. - t, 1.05); float e = 1. - abs(vQ.x * 1.25 + (n - .5) * 1.5 * t * t + .22 * t * sin(uTime * 7. + vC2.w * 40. + t * 3.)) / max(w, .01); e -= (n2 - .35) * .9 * t + age * .35 * t; a *= smoothstep(.0, .22, e); if (a < .01) discard; c = mix(vec3(1.5, .32, .06), vec3(2.3, 1.5, .55), smoothstep(.18, .75, e - t * .35)); }
        else if (k < 2.5) { a *= smoothstep(1., .0, r); a *= a; c *= 2.2; gl_FragColor = vec4(c * a, 0.); return; }
        else if (k < 3.5) { a *= smoothstep(1., .75, r); c *= mix(uShade, uSunCol * 1.2, smoothstep(.2, -.3, vQ.y)) * uDay; }
        else if (k > 7.5 && k < 8.5) { float w = 1. - vQ.y * vQ.y, e = 1. - abs(vQ.x) / max(w * (.35 + .65 * smoothstep(-1., .6, vQ.y)), .01); a *= smoothstep(.0, .35, e); if (a < .01) discard; c = mix(c * .95, vec3(1.2), smoothstep(.35, .95, e)); gl_FragColor = vec4(c * a, a * .9); return; }
        else if (k > 5.5) { float w = mix(.30, .05, age), b = smoothstep(1., .97, r) * smoothstep(1. - w - .06, 1. - w * .35, r); a *= b; c = mix(c, vec3(1.), .35 * b); gl_FragColor = vec4(c * a * 1.25, a * .45); return; }
        else if (k > 4.5) { float q4 = pow(abs(vQ.x), .42) + pow(abs(vQ.y), .42), q2 = pow(abs(vQ.x + vQ.y) * .92, .46) + pow(abs(vQ.x - vQ.y) * .92, .46), e = max(1. - q4, .55 - q2 * .8); a *= smoothstep(.0, .05, e); if (a < .01) discard; c = mix(c * 1.15, vec3(1.55), smoothstep(.05, .20, e)); gl_FragColor = vec4(c * a, a * .7); return; }
        else { a *= smoothstep(1., .9, length(vQ * vec2(1.5, 1.))); if (a < .1) discard; c *= mix(uShade, uSunCol * 1.1, .7) * uDay; c = fogged(c, vW); }
        gl_FragColor = vec4(c * a, a); }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 80;
  }
  add(p: Puff) {
    if (this.live.length >= this.limit) this.live.splice((this.r() * this.live.length) | 0, 1); const c = col(p.hex ?? '#ffffff');
    this.live.push({ x: p.x, y: p.y, z: p.z, vx: p.vx ?? 0, vy: p.vy ?? 0, vz: p.vz ?? 0, s: p.size ?? 0.3, gr: p.grow ?? 0, t: 0, life: p.life ?? 1, r: c.r, g: c.g, b: c.b, a: p.a ?? 1, kind: p.kind ?? 0, drag: p.drag ?? 0.6, gy: p.g ?? 0, rot: this.r() * 6.28, spin: p.spin ?? (this.r() - 0.5) * 0.8, seed: this.r(), wind: p.wind ?? 0.3 });
  }
  /** Convenience: a scatter of the same thing. */
  burst(n: number, p: Puff, spread = 0.3, speed = 1) { for (let i = 0; i < n; i++) { const a = this.r() * 6.283, u = this.r() * 2 - 1, k = Math.sqrt(1 - u * u); this.add({ ...p, x: p.x + Math.cos(a) * k * spread * this.r(), y: p.y + u * spread * this.r(), z: p.z + Math.sin(a) * k * spread * this.r(), vx: (p.vx ?? 0) + Math.cos(a) * k * speed * this.r(), vy: (p.vy ?? 0) + u * speed * this.r(), vz: (p.vz ?? 0) + Math.sin(a) * k * speed * this.r(), size: (p.size ?? 0.3) * lerp(0.6, 1.3, this.r()), life: (p.life ?? 1) * lerp(0.6, 1.25, this.r()) }); } }
  rand() { return this.r(); }
  update(dt: number) {
    const W = U.uWind.value, wx = W.x * W.z * 2.2, wz = W.y * W.z * 2.2, L = this.live; let n = 0;
    for (let i = 0; i < L.length; i++) { const p = L[i]; p.t += dt; if (p.t >= p.life) continue; L[n++] = p; const k = Math.exp(-p.drag * dt); p.vx = wx * p.wind + (p.vx - wx * p.wind) * k; p.vz = wz * p.wind + (p.vz - wz * p.wind) * k; p.vy = p.vy * (p.kind === 3 || p.kind > 12 ? 1 : k) - p.gy * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += p.gr * dt; p.rot += p.spin * dt; }
    L.length = n; const c = G.r.camera.position; if (n < 400) L.sort((a, b) => (b.x - c.x) ** 2 + (b.y - c.y) ** 2 + (b.z - c.z) ** 2 - (a.x - c.x) ** 2 - (a.y - c.y) ** 2 - (a.z - c.z) ** 2);
    for (let i = 0; i < n; i++) { const p = L[i], q = p.t / p.life, fade = p.kind === 11 ? clamp((1 - q) * 12) * clamp(q * 14) : (p.kind >= 5 && p.kind < 10) || p.kind >= 12 ? clamp((1 - q) * 2.6) : p.kind === 1 ? clamp((1 - q) * 3) * clamp(q * 9) : clamp(q * 7) * clamp((1 - q) * 2.2); this.A.set([p.x, p.y, p.z, p.kind === 1 ? p.s * (1 - q * 0.6) : p.s], i * 4); this.B.set([p.r, p.g, p.b, p.a * fade], i * 4); if ((p.kind >= 8 && p.kind < 11) || p.kind === 12 || p.kind === 13) this.C.set([p.kind, Math.atan2(p.vx, p.vz), q, Math.atan2(p.vy, Math.hypot(p.vx, p.vz))], i * 4); else this.C.set([p.kind, p.kind === 3 ? 0 : p.rot, q, p.seed], i * 4); }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; for (const k of ['iA', 'iB', 'iC']) { const a = this.geo.attributes[k] as THREE.InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
  count() { return this.live.length; }
}

/** Snow, pollen, fireflies, dust: a box of specks that is always round the camera. Moved entirely by the GPU. */
export class Motes {
  mesh: THREE.Mesh; u = { uAmt: { value: 0 }, uCol: { value: new THREE.Color() }, uSize: { value: 0.03 }, uFall: { value: 0.1 }, uGlowy: { value: 0 }, uBox: { value: 26 }, uDrift: { value: new THREE.Vector3() } }; max = 2600; private geo: THREE.InstancedBufferGeometry;
  constructor() {
    const g = (this.geo = new THREE.InstancedBufferGeometry()), r = rng(9), a = new Float32Array(this.max * 4); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iS', new THREE.InstancedBufferAttribute(a, 4));
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...this.u }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: COMMON + /* glsl */ `attribute vec4 iS; uniform float uSize, uFall, uBox, uGlowy; uniform vec3 uDrift; varying vec2 vQ; varying float vA;
      void main(){ vQ = position.xy; vec3 p = iS.xyz * uBox + uDrift * (.7 + .6 * iS.w); p.y -= uTime * uFall * (.6 + .8 * iS.w); p += vec3(sin(uTime * (.5 + iS.w) + iS.x * 40.), sin(uTime * .7 + iS.y * 30.) * .6, cos(uTime * (.6 + iS.w * .7) + iS.z * 50.)) * mix(.35, .9, uGlowy);
        vec3 c = cameraPosition; bool deep = uSea.w > .5; p = mod(p - c + uBox * .5, uBox) - uBox * .5 + c; float d = length(p - c); vA = smoothstep(uBox * .5, uBox * .3, d) * smoothstep(1.2, 3., d) * mix(1., .35 + .65 * smoothstep(-.2, .9, sin(uTime * (1.2 + iS.w * 1.7) + iS.w * 60.)), uGlowy);
        float s = uSize * (.55 + .9 * iS.w); s = max(s, d * .0011); vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        if (deep) vA *= .6; gl_Position = (deep ? p.y > uWater - .06 : p.y < uWater + .02) || uClip > -900. ? vec4(0., 0., -9., 1.) : projectionMatrix * viewMatrix * vec4(p + (X * position.x + Y * position.y) * s, 1.); }`,
      fragmentShader: COMMON + /* glsl */ `uniform vec3 uCol; uniform float uGlowy; varying vec2 vQ; varying float vA; void main(){ float r = length(vQ), a = smoothstep(1., mix(.55, .0, uGlowy), r) * vA; a = mix(a, a * a, uGlowy); vec3 c = uCol * mix(mix(uShade, uSunCol, .7) * uDay * 1.1, vec3(2.4), uGlowy); gl_FragColor = vec4(c * a, a * (1. - uGlowy)); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 79;
  }
  private t = 0;
  update(dt: number, k: number) { // table: amount, colour, size, fall, glow
    const T: [number, string, number, number, number][] = [[0.16, '#fff3c4', 0.028, -0.05, 0], [1, '#ffffff', 0.055, 1.5, 0], [0.12, '#fffbe0', 0.024, 0.04, 0], [0.05, '#ffffff', 0.02, 0.02, 0], [0.14, '#ffd27a', 0.07, -0.06, 1], [0.1, '#e8b79a', 0.022, 0.05, 0]], s = clamp(G.s, 0, 5), i = Math.min(4, Math.floor(s)), t = s - i, a = T[i], b = T[i + 1], deep = U.uSea.value.w > 0.5, w: [number, number | string, number, number, number] = deep ? (Math.round(s) === 4 ? [0.30, '#9af4ff', 0.034, -0.03, 1] : [0.46, '#ffffff', 0.0105, 0.012, 0]) : t < 0.5 ? a : b, fade = Math.abs(t - 0.5) * 2;
    this.u.uAmt.value = w[0] * fade; this.u.uCol.value.copy(col(w[1] as string)); this.u.uBox.value = deep ? 15 : 26; this.u.uSize.value = w[2]; this.u.uFall.value = w[3]; this.u.uGlowy.value = w[4]; const W = U.uWind.value, f = w === T[1] ? 3.4 : 0.5; this.t += dt; this.u.uDrift.value.x += W.x * W.z * f * dt; this.u.uDrift.value.z += W.y * W.z * f * dt; if (Math.abs(this.u.uDrift.value.x) > 260) this.u.uDrift.value.x %= 26; if (Math.abs(this.u.uDrift.value.z) > 260) this.u.uDrift.value.z %= 26;
    this.geo.instanceCount = Math.floor(this.max * this.u.uAmt.value * k); this.mesh.visible = this.geo.instanceCount > 0;
  }
}
