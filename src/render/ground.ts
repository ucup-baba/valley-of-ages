import * as THREE from 'three';
import { U } from './uniforms';
import { COMMON, FOG, SHADOW, TOON, WIND } from './glsl';
import { rng } from '../core/rng';

/** Ground colour as a function of position, so the grass roots and the soil under them always agree. */
export const GROUND = /* glsl */ `
uniform sampler2D uHeight, uMaskA, uMaskB;
uniform float uMix, uPave, uIce, uGrassAmt;
uniform vec3 uGrassA, uGrassB, uDirt, uSand, uRock, uTip, uSpecial;
struct Ground { vec3 c; float grass; float ao; float snow; float rock; };
vec4 heightAt(vec2 p){ return texture2D(uHeight, (p / 1.25 + 96.5) / 193.); }
Ground ground(vec3 W, vec3 N){
  Ground g; vec2 uv = W.xz / 240. + .5;
  vec4 m = mix(texture2D(uMaskA, uv), texture2D(uMaskB, uv), uMix);
  vec4 a = texture2D(uPaint, W.xz * .019), b = texture2D(uPaint, W.xz * .11 + .3), f = texture2D(uPaint, W.zx * .47);
  vec3 c = mix(uGrassA, uGrassB, smoothstep(.32, .68, a.r * .65 + b.r * .35));
  c *= .86 + .28 * b.b; c = mix(c, c * vec3(1.1, 1.02, .82), smoothstep(.55, .8, a.g) * .6);
  float beach = smoothstep(uWater + 1.05, uWater + .3, W.y + (b.r - .5) * 1.1);
  float path = smoothstep(.36, .74, m.r + (b.r - .5) * .8 + (f.r - .5) * .45);
  float sp = smoothstep(.3, .62, m.b + (b.r - .5) * .4 * (1. - uPave) + (f.r - .5) * .15);
  float rock = smoothstep(.74, .58, N.y + (b.r - .5) * .24 + (f.r - .5) * .08);
  c = mix(c, uSand * (.88 + .24 * b.b), beach);
  c = mix(c, uDirt * (.80 + .22 * f.r + .2 * b.b), path * (1. - beach * .5));
  vec3 spc = uSpecial * (.86 + .28 * f.r);
  if (uPave > 0.) { // flagstones in the city
    vec2 q = W.xz * .62 + (b.rg - .5) * .05; q.x += .5 * step(1., mod(floor(q.y), 2.)); vec2 e = abs(fract(q) - .5);
    float ln = smoothstep(.44, .485, max(e.x, e.y));
    spc = mix(spc, uSpecial * (.93 + .1 * hash12(floor(q))) * mix(1., .8, ln), uPave);
  }
  c = mix(c, spc, sp);
  vec3 rk = uRock * (.72 + .5 * f.b * .6 + .3 * b.r); rk *= 1. - .22 * smoothstep(.45, .8, f.g);
  c = mix(c, rk, rock);
  g.snow = 0.;
  if (uSnow > 0.) {
    float s = (W.y + 2.5) / 10.5 + (a.r - .5) * 1.25 + (b.r - .5) * .55;
    g.snow = uSnow * smoothstep(.36, .56, s) * smoothstep(.55, .72, N.y + (b.r - .5) * .2) * (1. - path * .55);
    c = mix(c, vec3(.89, .925, .985) * (.95 + .08 * b.b), g.snow);
  }
  float wet = smoothstep(uWater + .42, uWater + .02, W.y + (b.r - .5) * .3) * (1. - uIce);
  c *= mix(1., .7, wet);
  g.c = c; g.rock = rock;
  g.grass = m.g * (1. - path) * (1. - sp) * (1. - rock) * (1. - beach) * uGrassAmt;
  g.ao = 1. - m.a * .75;
  return g;
}
`;

export function groundMaterial(): THREE.ShaderMaterial {
  const vertexShader = COMMON + /* glsl */ `
    uniform float uRim; varying vec3 vW, vN;
    void main(){
      vec3 p = position; float far = smoothstep(112., 170., length(p.xz));
      p.y = mix(p.y, p.y * uRim, far);
      vW = p; vN = normalize(mix(normal, normal * vec3(uRim, 1., uRim), far));
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U }, vertexShader,
    fragmentShader: COMMON + SHADOW + FOG + TOON + GROUND + /* glsl */ `
    varying vec3 vW, vN;
    void main(){
      if (vW.y < uClip) discard;
      vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
      Ground g = ground(vW, N);
      vec4 pt = texture2D(uPaint, vW.xz * .23);
      float br = mix(pt.r, pt.b, .5), sh = sunShadow(vW, N, pt.b);
      vec3 c = toon(g.c, N, V, vW, g.ao, br, sh, 0., 0.);
      float under = uWater - vW.y;
      if (under > 0. && uIce < .5) { // caustics, then the water's own colour closes over it
        float k1 = texture2D(uPaint, vW.xz * .16 + uTime * .021).g, k2 = texture2D(uPaint, vW.xz * .19 - uTime * .017 + .4).g;
        c += uSunCol * smoothstep(.62, .2, abs(k1 - k2) * 5.) * .22 * sh * uDay * smoothstep(0., .4, under) * exp(-under * .45) * (1. - uIce);
      }
      gl_FragColor = vec4(bubbled(fogged(c, vW), vW), 1.);
    }`,
  });
  m.userData.depth = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }', polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });
  return m;
}

/** Two rings of instanced blades that follow the player: dense and fine close by, broad tufts further out. */
export class Grass {
  group = new THREE.Group();
  private rings: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; max: number }[] = [];
  constructor() {
    this.ring(15, 34000, true, 5); this.ring(52, 60000, false, 6);
  }
  private ring(R: number, count: number, near: boolean, seed: number) {
    const g = new THREE.InstancedBufferGeometry(), r = rng(seed), off = new Float32Array(count * 4);
    for (let i = 0; i < count * 4; i++) off[i] = r();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(near ? [-1, 0, 0, 1, 0, 0, -0.72, 0.5, 0, 0.72, 0.5, 0, 0, 1, 0] : [-1, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
    g.setIndex(near ? [0, 1, 2, 2, 1, 3, 2, 3, 4] : [0, 1, 2]);
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
    g.instanceCount = count;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uCenter: { value: new THREE.Vector2() }, uR: { value: R } }, side: THREE.DoubleSide, defines: near ? { NEAR: 1 } : {},
      vertexShader: COMMON + WIND + SHADOW + FOG + TOON + GROUND + /* glsl */ `
      attribute vec4 aOff; uniform vec2 uCenter; uniform float uR;
      varying vec3 vC;
      void main(){
        vec2 p = mod(aOff.xy * 2. * uR - uCenter + uR, 2. * uR) - uR + uCenter;
        vec4 hn = heightAt(p);
        // blades outside the view cost nothing more than this
        vec4 cp = projectionMatrix * viewMatrix * vec4(p.x, hn.x + .3, p.y, 1.);
        if (cp.w < -.6 || abs(cp.x) > cp.w * 1.08 + .8 || abs(cp.y) > cp.w * 1.15 + 1.) { gl_Position = vec4(0., 0., -9., 1.); vC = vec3(0.); return; }
        vec3 N = vec3(hn.y, sqrt(max(.05, 1. - hn.y * hn.y - hn.z * hn.z)), hn.z);
        vec3 base = vec3(p.x, hn.x, p.y);
        Ground g = ground(base, N);
        vec2 dc = p - cameraPosition.xz; float dist = length(dc), rim = length(p - uCenter) / uR;
        float clump = texture2D(uPaint, p * .083).r, tall = texture2D(uPaint, p * .017 + .6).r;
        float edge = 1. - smoothstep(.78, 1., rim);
        #ifndef NEAR
          edge *= smoothstep(10., 15., length(p - uCenter)) * .999 + .001;
        #endif
        float amt = g.grass * edge * step(aOff.z * .9, g.grass * (.55 + clump * .9));
        float h = (.17 + .3 * aOff.w * aOff.w + .32 * smoothstep(.45, .75, clump) + .28 * smoothstep(.55, .8, tall)) * amt * mix(1., .45, g.snow);
        #ifdef NEAR
          float w = .021 + .012 * aOff.z;
        #else
          float w = .05 + .03 * aOff.z; h *= 1.08;
        #endif
        h *= smoothstep(.4, 2.1, length(vec3(dc.x, hn.x + .35 - cameraPosition.y, dc.y))); // none in front of the lens
        w = max(w, dist * .0011) * step(.02, h);
        float ya = aOff.w * 6.283 + aOff.z * 19.; vec2 side = vec2(cos(ya), sin(ya));
        vec2 face = normalize(vec2(-dc.y, dc.x) + 1e-4); side = normalize(mix(side, face * sign(dot(face, side) + 1e-4), .55));
        float y = position.y, t = y * y, gu = gust(p);
        vec3 W = base + vec3(side.x, 0., side.y) * position.x * w * (1. - y * .35) + vec3(0., y * h, 0.);
        vec2 lean = vec2(sin(ya * 1.7), cos(ya * 2.3)) * .22 * h;
        lean += uWind.xy * uWind.z * h * (gu * .95 + sin(uTime * 2.2 + p.x * .6 + p.y * .4 + aOff.z * 2.) * .10 * (.4 + gu));
        vec3 pd = base - uPlayer; float pr = length(pd.xz);
        float push = smoothstep(.95, .15, pr) * smoothstep(1.6, .3, abs(pd.y));
        lean += normalize(pd.xz + 1e-4) * push * .55 * h; W.y -= push * h * .55 * t;
        W.xz += lean * t; W.y -= dot(lean, lean) / max(h, .05) * .5 * t;
        // lit per vertex: a blade is a few pixels wide, so nothing is lost
        vec3 tip = mix(uTip * mix(vec3(1.), g.c / max(max(g.c.r, g.c.g), .1), .25) * (.88 + .3 * aOff.w), vec3(.92, .95, 1.), g.snow * .8) * (1. + .22 * gu * uWind.z);
        vec3 V = normalize(cameraPosition - W), up = normalize(vec3(0., 1., 0.) + uSunDir * .25);
        float br = texture2D(uPaint, W.xz * .23).b, sh = sunShadow(W, up, br);
        vC = bubbled(fogged(toon(mix(g.c, tip, smoothstep(.12, 1., y) * .85), up, V, W, g.ao * mix(.72, 1., y), br, sh, 0., .55 * y), W), W);
        gl_Position = W.y < uClip ? vec4(0., 0., -9., 1.) : projectionMatrix * viewMatrix * vec4(W, 1.);
      }`,
      fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.); }',
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    this.group.add(mesh); this.rings.push({ mesh, mat, max: count });
  }
  /** `amount` 0..1 scales the number of blades; the rings slide forward so fewer are spent behind the camera. */
  update(p: THREE.Vector3, dir: THREE.Vector3, amount: number) {
    for (const [i, r] of this.rings.entries()) {
      const R = r.mat.uniforms.uR.value, k = R * (i ? 0.72 : 0.55), l = Math.hypot(dir.x, dir.z) || 1;
      r.mat.uniforms.uCenter.value.set(p.x + (dir.x / l) * k, p.z + (dir.z / l) * k);
      (r.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.floor(r.max * amount);
      r.mesh.visible = U.uGrassAmt.value > 0.02 && amount > 0;
    }
  }
}
