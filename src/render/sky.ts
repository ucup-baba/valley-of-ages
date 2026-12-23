import * as THREE from 'three';
import { U } from './uniforms';
import { COMMON } from './glsl';

/** Painted sky: gradient, layered ridges, brushed clouds, sun, stars and the great ring. One full-screen-ish dome. */
export const SKYFN = /* glsl */ `
uniform vec3 uCloudA, uCloudB; uniform float uCloud, uStars, uSunSize, uRidge; uniform vec2 uRing;
float ridge(float az, float k, float s){ // periodic in azimuth
  vec2 p = vec2(cos(az), sin(az)) * k; return texture2D(uPaint, p + s).r * .7 + texture2D(uPaint, p * 3.1 + s * 2.).r * .3;
}
vec3 sky(vec3 d, float detail){
  float up = d.y, sd = dot(d, uSunDir);
  vec4 wash = texture2D(uPaint, d.xz / (abs(up) + .55) * .22);
  float e = up + (wash.r - .5) * .07;
  vec3 c = mix(uFog, uSky, smoothstep(-.02, .42, e));
  c = mix(c, uSky * vec3(.72, .78, .92), smoothstep(.45, 1.1, e) * .55);
  float big = smoothstep(3., 8., uSunSize);
  c = mix(c, uGlow, pow(sat(sd), mix(6., 14., big)) * .55 * smoothstep(-.25, .15, up)); c += uGlow * pow(sat(sd), 60.) * .25 * (1. - big);
  c *= uDay; float night = 1. - uDay;
  // stars
  float sta = max(uStars, night * .9);
  if (sta > .01 && up > -.02) {
    vec3 q = d * 88.; vec3 id = floor(q); float h = fract(sin(dot(id, vec3(12.99, 78.23, 37.72))) * 43758.5);
    vec3 o = fract(q) - .5 - (fract(vec3(h * 17., h * 71., h * 131.)) - .5) * .5; float tw = .65 + .35 * sin(uTime * (1. + h * 3.) + h * 60.);
    float s = step(.986 - .012 * sta, h) * smoothstep(.2, .02, length(o)) * tw;
    c += mix(vec3(1., .86, .72), vec3(.8, .9, 1.), fract(h * 91.)) * s * sta * 1.5 * smoothstep(.02, .3, up) * (1. - .75 * smoothstep(.4, 1., sd));
    c += uSky * sta * .30 * smoothstep(.50, .85, texture2D(uPaint, d.xy * .55 + d.z * .2).r) * smoothstep(.05, .4, up);
  }
  // sun: a disc with a painted edge; at the end of the world it is most of the horizon
  float ang = acos(clamp(sd, -1., 1.)), R = .022 * uSunSize;
  vec3 tx = normalize(cross(uSunDir, vec3(0., 1., 0.))); vec2 sp = vec2(dot(d, tx), dot(d, cross(tx, uSunDir))) / R;
  float sn = texture2D(uPaint, sp * .17 + .5).r;
  float disc = smoothstep(1. + .02 / R * .02, 1. - .10 / (1. + uSunSize), ang / R + (sn - .5) * .05 * big);
  vec3 sunc = mix(mix(uGlow, vec3(1.), .7) * 2.4, mix(vec3(.80, .13, .075), vec3(1.0, .27, .12), smoothstep(1.05, .2, ang / R) + (texture2D(uPaint, vec2(sp.x * .10, sp.y * .5)).b - .5) * .7), big);
  c += uGlow * exp(-max(ang - R, 0.) * mix(9., 7., big)) * mix(.34, .30, big) * uDay;
  if (uSunDir.y > -.2) c = mix(c, sunc * max(uDay, .35), disc);
  // the ring round the world, whole in 2140 and in pieces long after
  float ra = max(uRing.x, uRing.y);
  if (ra > .01) {
    vec3 n = normalize(vec3(.42, .62, -.66)), a = normalize(cross(n, vec3(0., 1., 0.))), b = cross(n, a);
    float t = atan(dot(d, b), dot(d, a)), off = dot(d, n) - .16;
    float seg = floor(t * 14.), rnd = fract(sin(seg * 12.7) * 4375.5), brk = smoothstep(.42, .5, texture2D(uPaint, vec2(t * .21, .3)).r);
    off += uRing.y * (rnd - .5) * .05 * brk;
    float band = smoothstep(.0245, .0215, abs(off)), inner = smoothstep(.012, .010, abs(off)), alive = mix(1., brk * step(.35, rnd), uRing.y);
    vec3 rc = mix(vec3(.93, .96, 1.), vec3(.62, .73, .86), inner); rc *= .82 + .2 * step(.5, fract(t * 28.)) * (1. - inner);
    rc += vec3(1., .85, .55) * step(.93, fract(t * 56.)) * inner * uRing.x;
    c = mix(c, mix(c, rc * mix(uSunCol, vec3(1.), .5) * (uDay * .85 + .15), .74), band * alive * ra * smoothstep(.02, .22, up));
  }
  // clouds: a high painted sheet and a bank of cumulus along the horizon
  if (up > .0) {
    vec2 p = d.xz / (up + .22) * .16 + uWind.xy * uTime * .0011;
    float pf = texture2D(uPaint, p * 1.9 + .4).g, st = texture2D(uPaint, p * 3.3 + .1).b;
    float n = texture2D(uPaint, p * .8).r * .60 + texture2D(uPaint, p * 2.3 + .2).r * .20 + pf * .24 + (st - .5) * .05;
    vec2 pl = p + uSunDir.xz * .03; float n2 = texture2D(uPaint, pl * .8).r * .60 + texture2D(uPaint, pl * 2.3 + .2).r * .20 + texture2D(uPaint, pl * 1.9 + .4).g * .24;
    float cov = .74 - uCloud * .36, m = smoothstep(cov, cov + .05, n) * smoothstep(.03, .2, up);
    float lit = smoothstep(-.05, .07, n - n2 + .02) * .6 + smoothstep(cov + .2, cov + .03, n) * .4;
    vec3 cc = mix(uCloudB, uCloudA, sat(lit)); cc += uGlow * pow(sat(sd), 8.) * .35;
    c = mix(c, cc * (uDay * .92 + .08), m * .92 * (1. - big * .85 * smoothstep(R * 1.5, R * .8, ang)));
  }
  float az = atan(d.x, -d.z);
  float bank = .05 + .17 * smoothstep(.42, .72, ridge(az, .19, .13)) * (.4 + uCloud), puff = textureLod(uPaint, vec2(az * .159155 * 5., up * 1.76), 0.).g;
  float cb = smoothstep(bank + .05, bank - .01, up - puff * .055) * smoothstep(-.02, .06, up);
  c = mix(c, mix(uCloudB, uCloudA, smoothstep(.2, .75, puff + up * 1.2)) * (uDay * .95 + .05), cb * .72 * (1. - big));
  // ridges, each paler than the one in front
  float gap = 1. - smoothstep(.30, .62, abs(mod(az - 3.543 + 3.1416, 6.2832) - 3.1416));
  for (int i = 0; i < 4; i++) {
    float f = float(i), h = (.115 - f * .021) * (.35 + 1.3 * ridge(az, .10 + f * .07, .21 + f * .37)) * uRidge * mix(1., .28, gap) - .012;
    float k = smoothstep(h + .0025, h - .0025, up + (textureLod(uPaint, vec2(az * 3.8197, up * 9.), 0.).b - .5) * .006);
    vec3 rc = mix(mix(uFog, uSky, .30) , uShade * mix(uSky, uFog, .35) * .95, .18 + f * .17);
    rc = mix(rc, uFog, smoothstep(h, h - .10, up) * .75);
    c = mix(c, rc * uDay, k * step(.02, uRidge));
  }
  return mix(c, uFog * uDay, smoothstep(.0, -.05, up));
}
`;

export function skyDome(): THREE.Mesh {
  const g = new THREE.SphereGeometry(1, 48, 32);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U }, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: COMMON + SKYFN + 'varying vec3 vD; void main(){ vec3 d = normalize(vD); gl_FragColor = vec4(uSea.w > .5 ? murk(d) : sky(d, 1.), 1.); }',
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 50; // after everything opaque, so hidden sky costs nothing
  return mesh;
}
