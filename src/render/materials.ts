import * as THREE from 'three';
import { U } from './uniforms';
import { COMMON, FOG, SHADOW, TOON, VERT, WIND } from './glsl';

/** Material ids, stored per vertex. The table below gives each one its own handling of the brush. */
export const M = {
  plain: 0, wood: 1, bark: 2, leather: 3, cloth: 4, linen: 5, fur: 6, bone: 7, clay: 8, iron: 9, brass: 10, ice: 11, wax: 12, stone: 13, skin: 14, glass: 15,
  thatch: 16, plant: 17, glow: 18, ceramic: 19, scale: 20, crystal: 21, brick: 22, slate: 23, face: 24, hair: 25,
} as const;

//         u scale, v scale, strength, gloss        rim, stroke/cloud mix, warm shadow, light through
const TABLE: Record<keyof typeof M, [number, number, number, number, number, number, number, number]> = {
  plain: [0.35, 0.35, 0.2, 0, 0.25, 0.5, 0, 0], wood: [0.22, 1.1, 0.42, 0.05, 0.2, 1, 0.12, 0], bark: [0.3, 0.9, 0.62, 0, 0.25, 0.8, 0, 0], leather: [0.9, 0.9, 0.3, 0.3, 0.3, 0.4, 0.2, 0],
  cloth: [0.8, 1.8, 0.2, 0, 0.24, 0.6, 0.1, 0.05], linen: [1.1, 2.4, 0.15, 0, 0.4, 0.9, 0.15, 0.25], fur: [0.9, 3.4, 0.5, 0, 0.6, 1, 0.15, 0.1], bone: [0.6, 1.1, 0.22, 0.12, 0.25, 0.7, 0.25, 0.05],
  clay: [0.8, 1.4, 0.26, 0.04, 0.2, 0.7, 0.15, 0], iron: [0.7, 0.9, 0.3, 0.45, 0.35, 0.5, 0, 0], brass: [0.8, 1.2, 0.16, 1, 0.4, 0.6, 0.2, 0], ice: [0.2, 0.35, 0.3, 0.8, 0.8, 0.4, 0, 0.8],
  wax: [0.8, 0.8, 0.1, 0.3, 0.4, 0.3, 0.3, 0.5], stone: [0.24, 0.3, 0.44, 0, 0.18, 0.35, 0, 0], skin: [0.9, 0.9, 0.09, 0.05, 0.4, 0.3, 1, 0.12], glass: [0.3, 0.3, 0.1, 1, 0.8, 0.3, 0, 0.3],
  thatch: [0.5, 4.2, 0.6, 0, 0.2, 1, 0.15, 0], plant: [0.5, 0.9, 0.3, 0.04, 0.3, 0.7, 0, 0.5], glow: [0.6, 0.6, 0.08, 0, 0, 0.3, 0, 0], ceramic: [0.16, 0.22, 0.09, 0.35, 0.3, 0.4, 0, 0],
  scale: [1.0, 1.5, 0.42, 0.12, 0.35, 0.35, 0.1, 0], crystal: [0.6, 0.6, 0.15, 1, 1, 0.3, 0, 1], brick: [0.5, 0.8, 0.4, 0, 0.18, 0.6, 0.1, 0], slate: [0.5, 1.6, 0.4, 0.2, 0.25, 0.8, 0, 0],
  face: [0.9, 0.9, 0.05, 0, 0.4, 0.3, 1, 0.12], hair: [0.9, 1.6, 0.22, 0, 0.5, 1, 0.1, 0.1],
};
const rows = Object.keys(M) as (keyof typeof M)[];
const vec = (i: number) => rows.map((k) => `vec4(${TABLE[k].slice(i, i + 4).map((n) => n.toFixed(3)).join(',')})`).join(',');
export const TABLES = `const vec4 MA[${rows.length}] = vec4[${rows.length}](${vec(0)});\nconst vec4 MB[${rows.length}] = vec4[${rows.length}](${vec(4)});\n`;

const FRAG = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec4 vCol; flat varying vec4 vMat;
#ifdef LEAF
uniform sampler2D uAtlas;
#endif
#ifdef COAT
uniform vec4 uCoat;
#endif
#if defined(LEAF) || defined(PEEP)
uniform vec4 uPeep;
/** Leaves, and pillars, between the camera and whoever it is following: 0 gone, 1 there. */
float peep(){
  if (uPeep.w <= 0. || uClip > -900.) return 1.; vec3 a = uPeep.xyz - cameraPosition, q = vW - cameraPosition; float L = max(length(a), .01), s = dot(q, a) / L;
  return s > L - .9 ? 1. : smoothstep(.55, 1.05, length(q - a * (s / L)) / (max(s, 0.) / L * uPeep.w + .12));
}
#endif
#ifdef GHOST
uniform float uAlpha;
#endif
void main(){
  if (vW.y < uClip) discard;
  vec3 V = normalize(cameraPosition - vW), N = normalize(vN), alb = vCol.rgb * vCol.rgb;
  #ifdef LEAF
    vec4 tex = texture2D(uAtlas, vUv);
    #ifdef A2C
      float al = sat((tex.a - .42) / max(fwidth(tex.a), .0001) + .5) * peep();
      if (al < .02) discard;
    #else
      float al = 1.; if (tex.a < .42 || hash12(floor(gl_FragCoord.xy)) > peep() + .001) discard;
    #endif
    vec4 pt = texture2D(uPaint, vW.xz * .09 + vW.y * .07);
    alb *= tex.rgb; alb *= .86 + .3 * pt.r;
    float emit = vMat.z / 255., sh = sunShadow(vW, N, pt.b);
    vec3 c = toon(alb, N, V, vW, vCol.a, pt.b, sh, 0., .75);
    c = mix(c, vec3(.94, .96, 1.) * mix(uShade * .95, uSunCol * 1.16, sat(N.y * .6 + .5) * sh) * uDay, uSnow * smoothstep(.25, .75, N.y + (pt.r - .5) * .9) * step(.5, vMat.w / 255.));
    c += tex.rgb * alb * emit * 5.;
  #else
    if (!gl_FrontFacing) N = -N;
    float al = 1.;
    #ifdef PEEP
      #ifdef A2C
        al = peep(); if (al < .02) discard;
      #else
        if (hash12(floor(gl_FragCoord.xy)) > peep() + .001) discard;
      #endif
    #endif
    int id = int(vMat.x + .5); vec4 A = MA[id], B = MB[id];
    vec4 pt = texture2D(uPaint, vUv * A.xy), big = texture2D(uPaint, vW.xz * .043 + vW.y * .061);
    float br = mix(pt.r, pt.b, B.y);
    alb *= 1. + (br - .5) * A.z * 1.7; alb *= mix(vec3(.95, .98, 1.05), vec3(1.05, 1.01, .93), big.r);
    alb *= 1. - .14 * smoothstep(.62, .9, pt.g) * step(.25, A.z);
    float sh = sunShadow(vW, N, pt.b), ndv = sat(dot(N, V));
    vec3 c = toon(alb, N, V, vW, vCol.a, br, sh, B.z, B.w * .6);
    float rim = smoothstep(.55, .95, 1. - ndv + (br - .5) * .25);
    c += rim * B.x * mix(uSky, uGlow, sat(dot(-V, uSunDir) * .5 + .5)) * (.25 + .75 * sh) * .42 * uDay * vCol.a;
    if (A.w > .75) { // brass, ice, glass, crystal: polished bands instead of a highlight
      vec3 R = reflect(-V, N); float h = R.y * .5 + .5 + (br - .5) * .13;
      vec3 dk = alb * mix(uShade, vec3(.62, .42, .30), id == 10 ? 1. : 0.) * .62;
      vec3 lt = mix(alb, vec3(1., .97, .86), .62) * 1.25 * mix(uShade, uSunCol, .3 + .7 * sh);
      vec3 m = mix(dk, alb * mix(uShade, uSunCol, .35 + .65 * sh) * 1.05, smoothstep(.40, .47, h));
      float flash = smoothstep(.60, .635, h) * (1. - smoothstep(.74, .775, h)) * .85 + smoothstep(.87, .9, h) * .4;
      #ifdef COAT
      flash *= 1. - .92 * smoothstep(.70, .95, N.y); // what is walked on is not polished
      #endif
      m = mix(m, lt, flash);
      c = mix(c, m * uDay, id == 10 ? .86 : .5);
    }
    float sp = pow(max(dot(N, normalize(V + uSunDir)), 0.), mix(12., 90., A.w));
    c += smoothstep(.45, .62, sp + (br - .5) * .3) * A.w * uSunCol * sh * .75 * uDay;
    if (uSnow > 0.) { // snow settles on whatever faces up
      float s = smoothstep(.42, .72, N.y + (pt.r - .5) * .7) * uSnow * step(.5, vMat.w / 255.);
      c = mix(c, vec3(.93, .95, 1.) * mix(uShade, uSunCol * 1.16, sat(dot(N, uSunDir) * 2.) * sh) * uDay, s);
    }
    #ifdef COAT
    if (uCoat.w > .01 && id != 18) { // moss, snow, petals or salt: an age settles on whatever stands still in it
      float s = smoothstep(.40, .78, N.y + (pt.r - .5) * .8 + (big.g - .5) * .9) * uCoat.w;
      c = mix(c, uCoat.rgb * (.82 + .36 * br) * mix(uShade, uSunCol * 1.16, sat(dot(N, uSunDir) * 2.) * sh) * uDay, s);
    }
    #endif
    float emit = vMat.z / 255.;
    c = mix(c, alb * (1. + emit * 2.2) * (.9 + .2 * br), sat(emit * 1.4));
  #endif
  c = bubbled(fogged(c, vW), vW);
  #ifdef GHOST
  al *= uAlpha;
  #endif
  gl_FragColor = vec4(c, al);
}
`;
const DEPTH_FRAG = /* glsl */ `
varying vec2 vUv; varying vec3 vW;
#ifdef LEAF
uniform sampler2D uAtlas;
#endif
void main(){
  #ifdef LEAF
  if (texture2D(uAtlas, vUv).a < .42) discard;
  #endif
  gl_FragColor = vec4(1.);
}
`;

export const atlasUniform = { value: null as THREE.Texture };
export interface ToonOpts { leaf?: boolean; stat?: boolean; grow?: { value: number }; side?: THREE.Side; near?: number; a2c?: boolean; ghost?: { value: number }; /** Gives way when it comes between the camera and whoever is being followed. */ peep?: boolean; /** What settles on it, and how much. */ coat?: { value: THREE.Vector4 } }

const leaves: THREE.ShaderMaterial[] = [];
/** Soft leaf edges want multisampling; without it they are cut out instead. */
export function setCoverage(on: boolean) { for (const m of leaves) { if (!!m.defines.A2C === on) continue; if (on) m.defines.A2C = 1; else delete m.defines.A2C; m.alphaToCoverage = on; m.needsUpdate = true; } }
/** The one material everything solid uses. `userData.depth` is its twin for the shadow maps. */
export function toonMaterial(o: ToonOpts = {}): THREE.ShaderMaterial {
  const defines: Record<string, any> = {};
  if (o.leaf) defines.LEAF = 1;
  if (o.stat) defines.STATIC = 1;
  if (o.near) defines.NEARONLY = o.near.toFixed(1);
  const uniforms: any = { ...U, uGrow: o.grow ?? { value: 1 }, uAtlas: atlasUniform };
  if (o.ghost) { uniforms.uAlpha = o.ghost; defines.GHOST = 1; }
  if (o.coat) { uniforms.uCoat = o.coat; defines.COAT = 1; }
  const soft = o.leaf || o.peep;
  const vertexShader = COMMON + WIND + VERT;
  const m = new THREE.ShaderMaterial({
    defines: { ...defines, ...(o.peep ? { PEEP: 1 } : {}), ...(soft && o.a2c ? { A2C: 1 } : {}) }, uniforms, vertexShader,
    fragmentShader: COMMON + SHADOW + FOG + TOON + TABLES + FRAG, side: o.leaf ? THREE.DoubleSide : o.side ?? THREE.FrontSide,
    transparent: !!o.ghost, depthWrite: true,
  });
  if (soft) leaves.push(m); if (soft && o.a2c) m.alphaToCoverage = true;
  m.userData.depth = new THREE.ShaderMaterial({
    defines, uniforms, vertexShader, fragmentShader: COMMON + DEPTH_FRAG, side: o.leaf ? THREE.DoubleSide : THREE.FrontSide,
    polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2,
  });
  return m;
}
