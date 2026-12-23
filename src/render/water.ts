import * as THREE from 'three';
import { U } from './uniforms';
import { COMMON, FOG, SHADOW } from './glsl';
import { SKYFN } from './sky';

const RIPPLES = 10;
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
      uniforms: { ...U, uScene: { value: null }, uSceneZ: { value: null }, uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2(1, 1) }, uRipple: { value: this.ripples }, uWaves: { value: 1 } },
      defines: { FANCY: 1 }, transparent: true, side: THREE.DoubleSide,
      vertexShader: COMMON + /* glsl */ `
      varying vec3 vW;
      void main(){ vW = vec3(position.x - 10., uWater, position.z + 40.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: COMMON + SHADOW + FOG + SKYFN + /* glsl */ `
      uniform sampler2D uScene, uSceneZ, uRefl, uHeight; uniform mat4 uReflM; uniform vec2 uRes; uniform vec4 uRipple[${RIPPLES}];
      uniform vec3 uWaterA, uWaterB; uniform float uIce, uWaves; varying vec3 vW;
      float bump(vec2 p){ return texture2D(uPaint, p * .035 + uTime * vec2(.006, .004)).r * .6 + texture2D(uPaint, p * .11 - uTime * vec2(.011, -.008)).r * .28 + texture2D(uPaint, p * .31 + uTime * .018).r * .12; }
      void main(){
        if (uClip > -900.) discard;
        vec2 p = vW.xz; vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
        float bed = abs(p.x) < 119. && abs(p.y) < 119. ? texture2D(uHeight, (p / 1.25 + 96.5) / 193.).r : mix(-7., 30., step(0., -p.y));
        float depth = vW.y - bed; if (depth < -.05) discard;
        float e = .35, b0 = bump(p), k = 1.7 * uWaves / (1. + dist * .02);
        vec2 dn = vec2(bump(p + vec2(e, 0.)) - b0, bump(p + vec2(0., e)) - b0) * k; float ring = 0.;
        for (int i = 0; i < ${RIPPLES}; i++) { vec4 r = uRipple[i]; if (r.z < 3.) { vec2 q = p - r.xy; float l = length(q), w = l - r.z * 1.5 - .15; float a = exp(-w * w * 26.) * r.w * smoothstep(3., .4, r.z); dn += q / max(l, .05) * a * .35 * sign(w); ring += a * smoothstep(.0, .5, r.z); } }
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
          vec3 c = mix(under * mix(vec3(1.), uWaterA * 1.5, sat(dp * .8)), body, 1. - exp(-dp * .62));
          float al = 1.;
        #else
          vec3 c = body; float al = 1. - exp(-depth * .95); al = max(al, fres);
        #endif
        c = mix(c, rc, fres * up * .92 + (up < 0. ? .0 : 0.));
        // sun path, painted as dabs
        float sp = pow(max(dot(R, uSunDir), 0.), mix(180., 24., smoothstep(2., 8., uSunSize)));
        c += mix(uGlow, vec3(1.), .4) * smoothstep(.25, .6, sp * (.45 + 1.1 * texture2D(uPaint, p * vec2(.13, .21) + uTime * .02).b)) * sh * uDay * mix(.8, .55, smoothstep(2., 8., uSunSize));
        // foam creeping up the shore
        float fw = texture2D(uPaint, p * .22 + uTime * .012).g, lap = sin(uTime * .7 + p.x * .11 + p.y * .07) * .10;
        float fo = smoothstep(.36 + lap, .02, depth) * smoothstep(.30, .55, fw + (.3 - depth)) + smoothstep(.05, .0, abs(depth - .52 - lap * 1.6)) * smoothstep(.45, .7, fw) * .7;
        fo = max(fo, ring * .55 * smoothstep(.25, .6, fw + ring * .4));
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
  update(dt: number) { for (const r of this.ripples) r.z += dt; }
  fancy(on: boolean) {
    if (!!this.mat.defines.FANCY === on) return;
    if (on) this.mat.defines.FANCY = 1; else delete this.mat.defines.FANCY;
    this.mat.needsUpdate = true;
  }
}
