import * as THREE from 'three';
import { U } from './uniforms';
import { COMMON, FOG, SHADOW } from './glsl';
import { SKYFN } from './sky';
import { smooth } from '../core/math';

const RIPPLES = 16;
/** How far the surface stands above or below its level just here: a lake breathes, the open sea rather more. */
export const swell = (x: number, z: number, t = U.uTime.value) => (0.011 + 0.024 * smooth(62, 100, Math.hypot(x, z))) * (Math.sin(x * 0.9 + t * 1.3) + Math.sin(z * 0.7 - t * 1.05 + 1.3) + 0.6 * Math.sin((x + z) * 1.5 + t * 2.1));
/** Lake, sea and ice: one sheet that follows the water level of the age. */
export class Water {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  private ripples = Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 99, 0)); // x, z, age, strength
  private next = 0;
  constructor() {
    const rings = [0, 8, 16, 26, 38, 54, 76, 104, 140, 200, 300, 460], seg = 48, pos: number[] = [], idx: number[] = [];
    for (const r of rings) for (let i = 0; i < seg; i++) pos.push(Math.cos((i / seg) * 6.28318) * r, 0, Math.sin((i / seg) * 6.28318) * r);
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < seg; i++) { const a = k * seg + i, b = k * seg + ((i + 1) % seg); idx.push(a, b, a + seg, b, b + seg, a + seg); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uScene: { value: null }, uSceneZ: { value: null }, uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2(1, 1) }, uRipple: { value: this.ripples }, /** Where the rings are, all together: middle and reach. */ uStir: { value: new THREE.Vector3(0, 0, -1) }, /** Something afloat: middle, radius at the waterline, 1 a boat with a dry inside, 0.5 somebody up to the neck, 0.75 something four times that size. There can be two of them. */ uHull: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uHullV: { value: [new THREE.Vector2(), new THREE.Vector2()] }, uCrown: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uMast: { value: [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0)] }, uSide: { value: new Float32Array(20) }, uWaves: { value: 1 } },
      defines: { FANCY: 1, HULLS: 1 }, transparent: true, side: THREE.DoubleSide,
      vertexShader: COMMON + /* glsl */ `
      varying vec3 vW;
      void main(){ vW = vec3(position.x - 10., uWater, position.z + 40.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: COMMON + SHADOW + FOG + SKYFN + /* glsl */ `
      uniform sampler2D uScene, uSceneZ, uRefl, uHeight; uniform mat4 uReflM; uniform vec2 uRes; uniform vec4 uRipple[${RIPPLES}], uHull[HULLS]; uniform vec3 uStir, uCrown[HULLS], uMast[HULLS]; uniform vec2 uHullV[HULLS]; uniform float uSide[HULLS * 10];
      uniform vec3 uWaterA, uWaterB; uniform float uIce, uWaves; varying vec3 vW;
      float bump(vec2 p){ return texture2D(uPaint, p * .035 + uTime * vec2(.006, .004)).r * .6 + texture2D(uPaint, p * .11 - uTime * vec2(.011, -.008)).r * .28 + texture2D(uPaint, p * .31 + uTime * .018).r * .12; }
      void main(){
        if (uClip > -900.) discard;
        vec2 p = vW.xz, hn = vec2(0.); float wash = 0.;
        for (int j = 0; j < HULLS; j++) { vec4 H = uHull[j]; if (H.w <= 0.) continue; vec2 hq = (p - H.xy) / (H.w > .6 && H.w < .9 ? 4. : 1.); float hl = length(hq), off = hl - H.z;
        if (H.w > .9 && hl < H.z + .5) { // a boat keeps the water out, right up to its side however it leans
          vec3 v = vW - uCrown[j]; float up = dot(v, uMast[j]), k = clamp(up / .045, 0., 8.99); int i = int(k) + j * 10; off = length(v - uMast[j] * up) - mix(uSide[i], uSide[i + 1], fract(k)); if (up > 0. && off < .006) discard;
        }
        if (hl < H.z + 9.) { // foam where the side meets the water, a wave before the bow, two arms of wake behind
          vec2 hc = hq / max(hl, .001); float d = max(off, 0.), s = length(uHullV[j]); vec2 f = uHullV[j] / max(s, .01); float go = smoothstep(.25, 2.4, s), ahead = max(dot(hc, f), 0.), back = -dot(hq, f), side = abs(hq.x * f.y - hq.y * f.x), n = texture2D(uPaint, p * .62 + uTime * .02).g, nr = texture2D(uPaint, p * .17 - uTime * .011).r - .5, bk = max(back, 0.), lace = smoothstep(.54, .42, n);
          float edge = smoothstep(.045 + (.03 + .15 * ahead) * go, .015, d + nr * .10 + (n - .6) * .05) * (.7 + .3 * go);
          float w = (side - H.z * .84 - bk * .25 + nr * .9 * sat(bk * .4)) * 6. / (1. + bk * .22), fade = smoothstep(-H.z * .7, H.z * .6, back) * exp(-bk * .52) * go, k = fade * (1. + nr * 1.8);
          float churn = smoothstep(H.z + bk * .12, .0, side) * smoothstep(H.z * .7, H.z * 1.3, back) * exp(-(back - H.z) * .7) * go;
          wash = max(wash, max(edge, max(smoothstep(.50, .16, abs(w)) * smoothstep(.12, .36, k), lace * max(exp(-w * w * .5) * smoothstep(.05, .5, k) * .75, churn * .9))));
          hn += hc * sin(d * 30. - uTime * 6.5) * exp(-d * 4.2) * (.035 + .05 * go) + vec2(f.y, -f.x) * sign(hq.x * f.y - hq.y * f.x) * w * exp(-w * w * .6) * fade * .32;
        } }
        vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
        float bed = abs(p.x) < 119. && abs(p.y) < 119. ? texture2D(uHeight, (p / 1.25 + 96.5) / 193.).r : mix(-7., 30., step(0., -p.y));
        float depth = vW.y - bed; if (depth < -.05) discard;
        float e = .35, b0 = bump(p), k = 1.7 * uWaves / (1. + dist * .02);
        vec2 dn = vec2(bump(p + vec2(e, 0.)) - b0, bump(p + vec2(0., e)) - b0) * k; float ring = 0., rn = texture2D(uPaint, p * .23 + uTime * .01).r - .5; dn += hn;
        if (distance(p, uStir.xy) < uStir.z) for (int i = 0; i < ${RIPPLES}; i++) { vec4 r = uRipple[i]; if (r.z < 2.6) { vec2 q = p - r.xy; float l = length(q), w = l - r.z * 1.5 - .15 + rn * (.10 + .12 * r.z); float a = r.w * smoothstep(2.6, .2, r.z); dn += q / max(l, .05) * a * w * exp(-w * w * 30.) * 2.6; ring += a * exp(-w * w * (260. + 260. * r.z)) * smoothstep(.0, .25, r.z) * smoothstep(-.32, .10, rn + a * .22); } }
        vec3 N = normalize(vec3(-dn.x, 1., -dn.y)); float up = cameraPosition.y > vW.y ? 1. : -1.;
        float sh = sunShadow(vW, vec3(0., 1., 0.), b0);
        float fres = .06 + .82 * pow(1. - sat(abs(dot(V, vec3(N.x * .5, N.y, N.z * .5)))), 3.4);
        vec3 body = mix(uWaterA, uWaterB, smoothstep(.15, 3.6, depth + (b0 - .5) * 1.4)) * mix(uShade, uSunCol * 1.06, .45 + .55 * sh) * uDay;
        vec3 R = reflect(-V, N); R.y = abs(R.y);
        vec3 rc = mix(uFog, uSky, smoothstep(0., .5, R.y)) * uDay;
        #ifdef FANCY
          vec4 rp = uReflM * vec4(vW, 1.); vec2 ruv = rp.xy / rp.w * .5 + .5 + dn * vec2(.35, .55);
          rc = texture2D(uRefl, clamp(ruv, .002, .998)).rgb;
          vec2 suv = gl_FragCoord.xy / uRes; float wob = sat(depth * .5) * .16 / (1. + dist * .06);
          vec2 q = clamp(suv + dn * wob, .002, .998); float vz = -(viewMatrix * vec4(vW, 1.)).z, sz = texture2D(uSceneZ, q).r;
          if (sz < vz) { q = suv; sz = texture2D(uSceneZ, q).r; } // never refract what stands in front of the water
          float thick = max(sz - vz, 0.) * dist / vz * (.35 + .65 * abs(V.y)), dp = up > 0. ? min(depth, thick) : depth;
          vec3 under = texture2D(uScene, q).rgb;
          vec3 c = mix(under * mix(vec3(1.), uWaterA * 1.5, sat(dp * .8)), body, 1. - exp(-dp * .40));
          float al = 1.; c = mix(c, rc, fres * max(up, 0.) * .92);
        #else
          // no picture to look into: what is down there colours itself (see fogged), the surface adds a film, and clouds by their broad shapes
          vec2 cp = R.xz / (R.y + .22) * .16 + uWind.xy * uTime * .0011; float cov = .74 - uCloud * .36;
          rc = mix(rc, mix(uCloudB, uCloudA, .62) * (uDay * .92 + .08), smoothstep(cov, cov + .05, texture2D(uPaint, cp * .8).r * .60 + texture2D(uPaint, cp * 2.3 + .2).r * .20 + .12) * smoothstep(.03, .2, R.y) * .85);
          float film = .14 * (1. - exp(-depth * 1.4)), f = fres * max(up, 0.) * .92, al = 1. - (1. - film) * (1. - f); vec3 c = (body * film * (1. - f) + rc * f) / max(al, .001);
        #endif
        if (up < 0.) { // from underneath: a round window with the sky in it, and a mirror all round that
          float ct = abs(dot(V, normalize(vec3(-dn.x * .8, 1., -dn.y * .8)))), win = smoothstep(.60, .68, ct + (b0 - .5) * .10); vec3 D = refract(-V, normalize(vec3(dn.x, -1., dn.y)), 1.33);
          vec3 out3 = mix(uFog, uSky, smoothstep(0., .6, D.y)) * uDay * 1.05 + uGlow * pow(max(dot(D, uSunDir), 0.), 40.) * uDay * .9;
          #ifdef FANCY
          if (D.y > .02) out3 = mix(out3, texture2D(uScene, clamp(gl_FragCoord.xy / uRes + dn * .05, .002, .998)).rgb, .75);
          #endif
          c = mix(murk(vec3(-V.x, V.y * .4, -V.z)) * 1.12 + uSunCol * uSea.rgb * net(p) * .16 * uDay, out3 * mix(vec3(1.), uSea.rgb * 1.6, .35), win) + uSunCol * uSea.rgb * smoothstep(.10, .0, abs(ct + (b0 - .5) * .10 - .63)) * .35 * uDay; al = 1.;
        }
        // sun path, painted as dabs
        float sp = pow(max(dot(R, uSunDir), 0.), mix(180., 24., smoothstep(2., 8., uSunSize)));
        float dab = smoothstep(.25, .6, sp * (.45 + 1.1 * texture2D(uPaint, p * vec2(.13, .21) + uTime * .02).b)) * sh * uDay * mix(.8, .55, smoothstep(2., 8., uSunSize));
        c += mix(uGlow, vec3(1.), .4) * dab; al = max(al, sat(dab * 1.1));
        // foam creeping up the shore
        float fw = texture2D(uPaint, p * .22 + uTime * .012).g, lap = sin(uTime * .7 + p.x * .11 + p.y * .07) * .10;
        float fo = smoothstep(.36 + lap, .02, depth) * smoothstep(.30, .55, fw + (.3 - depth)) + smoothstep(.055, .0, abs(depth - .50 - lap * 1.6 - (texture2D(uPaint, p * .47 - uTime * .009).r - .5) * .55)) * smoothstep(.44, .72, fw) * .55;
        fo = max(max(fo, wash), smoothstep(.10, .42, ring) * .85); if (up < 0.) fo *= .35;
        c = mix(c, vec3(.96, .98, .97) * mix(uShade, uSunCol, .3 + .7 * sh) * uDay, sat(fo) * .85); al = max(al, fo);
        if (uIce > .0) { // the frozen lake: cracks, old snow, a little depth
          vec2 q = p * .055, par = V.xz / max(V.y, .25) * .02; float cr = texture2D(uPaint, q).g, c2 = texture2D(uPaint, q * 1.9 + par + .3).g;
          float e1 = smoothstep(.28, .20, cr), e2 = smoothstep(.26, .20, c2) * .5, dr = smoothstep(.46, .62, texture2D(uPaint, p * .021 + .1).r + (texture2D(uPaint, p * vec2(.05, .16)).b - .5) * .35);
          vec3 ice = mix(uWaterB, uWaterA, .35 + .5 * texture2D(uPaint, q * .6 + par * 2.).r) * mix(uShade * 1.1, uSunCol * 1.15, .25 + .75 * sh);
          ice = mix(ice, rc, fres * .55); ice = mix(ice, vec3(.93, .97, 1.) * mix(uShade, uSunCol * 1.12, sh), max(max(e1, e2) * .8, dr * .92));
          ice += uGlow * smoothstep(.5, .9, sp) * .5 * (1. - dr);
          c = mix(c, ice * uDay, uIce); al = mix(al, 1., uIce);
        }
        gl_FragColor = vec4(bubbled(fogged(c, vW), vW), al * (depth < .0 ? 1. + depth * 20. : 1.));
      }`,
    });
    this.mat.uniforms.uWaterA = { value: new THREE.Color() }; this.mat.uniforms.uWaterB = { value: new THREE.Color() };
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 60;
  }
  ripple(x: number, z: number, strength = 1) { this.ripples[this.next].set(x, z, 0, strength); this.next = (this.next + 1) % RIPPLES; }
  /** Says what is afloat: a boat, dry inside, somebody swimming, or something with a very long back. A radius of 0 takes it away again. */
  /** The boat itself: its lowest point, which way its mast points, and how wide it is every 4.5 cm up that mast. */
  keel(crown: THREE.Vector3, mast: THREE.Vector3, side: Float32Array, who = 0) { const u = this.mat.uniforms; u.uCrown.value[who].copy(crown); u.uMast.value[who].copy(mast); u.uSide.value.set(side, who * 10); }
  float(x: number, z: number, r: number, vx = 0, vz = 0, what: 'boat' | 'person' | 'giant' = 'boat', who = 0) { const u = this.mat.uniforms, big = what === 'giant'; u.uHull.value[who].set(x, z, big ? r / 4 : r, r > 0 ? (what === 'boat' ? 1 : big ? 0.75 : 0.5) : 0); u.uHullV.value[who].set(vx, vz); }
  /** With company there may be a second hull; without it nobody has to work one out. */
  company(on: boolean) { const n = on ? 2 : 1; if (this.mat.defines.HULLS === n) return; this.mat.defines.HULLS = n; this.mat.needsUpdate = true; }
  update(dt: number) {
    let x = 0, z = 0, n = 0, m = -1; for (const r of this.ripples) { r.z += dt; if (r.z < 2.6) { x += r.x; z += r.y; n++; } }
    if (n) { x /= n; z /= n; for (const r of this.ripples) if (r.z < 2.6) m = Math.max(m, Math.hypot(r.x - x, r.y - z) + r.z * 1.5 + 0.8); } this.mat.uniforms.uStir.value.set(x, z, m);
  }
  fancy(on: boolean) {
    if (!!this.mat.defines.FANCY === on) return;
    if (on) this.mat.defines.FANCY = 1; else delete this.mat.defines.FANCY;
    this.mat.needsUpdate = true;
  }
}
