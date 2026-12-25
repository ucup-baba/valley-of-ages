/** GLSL shared by all materials. */
export const COMMON = /* glsl */ `
precision highp float;
uniform float uTime, uFogD, uDay, uWater, uClip, uSnow;
uniform vec3 uSunDir, uSunCol, uShade, uSky, uFog, uGlow, uPlayer;
uniform vec4 uWind, uBubble, uSea; uniform vec3 uDeep;
uniform sampler2D uPaint;
float sat(float x){ return clamp(x, 0., 1.); }
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// Sunlight on the bottom, through a surface that will not keep still.
float net(vec2 p){ float a = texture2D(uPaint, p * .16 + uTime * .021).g, b = texture2D(uPaint, p * .19 - uTime * .017 + .4).g; return smoothstep(.62, .2, abs(a - b) * 5.); }
vec3 netted(vec3 alb, vec3 N, vec3 W, float sh){
  float dip = uWater - W.y; if (dip < 0. || dip > 14. || uSnow > .5) return vec3(0.);
  return alb * uSunCol * net(W.xz - uSunDir.xz / max(uSunDir.y, .35) * dip) * (.30 + .70 * sat(N.y * .8 + .3)) * .46 * sh * smoothstep(0., .4, dip) * exp(-dip * .20);
}
// What there is to see when there is nothing but water that way: lighter up, darker down, lightest towards the sun.
// And from the sun come shafts, wandering as the surface above them does.
vec3 murk(vec3 d){
  vec3 S = normalize(uSunDir + vec3(0., .6, 0.)), X = normalize(cross(S, vec3(.03, .02, 1.))), Y = cross(X, S); float to = dot(d, S); vec2 h = normalize(vec2(dot(d, X), dot(d, Y)) + 1e-4), o = cameraPosition.xz * .006;
  float rays = smoothstep(.36, .66, texture2D(uPaint, h * .55 + o + uTime * .0045).r * .62 + texture2D(uPaint, h * 1.45 - o - uTime * .0060).g * .38) * smoothstep(-.35, .55, to) * smoothstep(1., .93, to) * smoothstep(-.35, .30, d.y);
  return uSea.rgb * (mix(.42, .95, smoothstep(-.8, .1, d.y)) + .55 * smoothstep(.05, .95, d.y) + 1.1 * pow(max(to, 0.), 7.) + .62 * rays) * uDay;
}
`;

export const WIND = /* glsl */ `
// Bands of wind that travel across the valley; the grass, trees and cloth all read the same field.
float gust(vec2 p){
  vec2 q = p * .011 - uWind.xy * uTime * (.05 + .035 * uWind.z);
  float a = texture2D(uPaint, q).r, b = texture2D(uPaint, q * 2.7 + .37).r;
  return smoothstep(.32, .78, a * .7 + b * .3);
}
vec3 sway(vec3 p, float k){
  float g = gust(p.xz), ph = p.x * .37 + p.z * .31;
  float w = (sin(uTime * 1.5 + ph) * .5 + sin(uTime * 2.7 + ph * 2.3) * .22) * (.35 + g) + g * .9;
  return vec3(uWind.x, -.1, uWind.y) * (w * k * uWind.z);
}
`;

export const SHADOW = /* glsl */ `
uniform highp sampler2DShadow uShS, uShD;
uniform mat4 uShSM, uShDM;
uniform vec2 uShK;
float tap4(highp sampler2DShadow s, vec3 p, float r){
  return (texture(s, p + vec3(-r, -.4 * r, 0.)) + texture(s, p + vec3(.4 * r, -r, 0.)) + texture(s, p + vec3(r, .4 * r, 0.)) + texture(s, p + vec3(-.4 * r, r, 0.))) * .25;
}
// Static map: the whole valley, drawn once per age. Dynamic map: whatever moves near the player, every frame.
float sunShadow(vec3 W, vec3 N, float brush){
  float s = 1.;
  vec3 q = W + N * .16 + vec3(brush - .5, 0., .5 - brush) * .3;
  if (uShK.x > .01) {
    vec3 p = (uShSM * vec4(q, 1.)).xyz;
    if (all(lessThan(abs(p - .5), vec3(.5)))) s = mix(1., tap4(uShS, p - vec3(0., 0., .0006), .0009), uShK.x);
  }
  if (uShK.y > .01) {
    vec3 p = (uShDM * vec4(W + N * .045 + vec3(brush - .5, 0., .5 - brush) * .05, 1.)).xyz;
    vec3 e = abs(p - .5);
    if (all(lessThan(e, vec3(.5)))) {
      float fade = 1. - smoothstep(.4, .5, max(e.x, e.y));
      s = min(s, mix(1., tap4(uShD, p - vec3(0., 0., .0008), .0011), uShK.y * fade));
    }
  }
  return s;
}
`;

export const FOG = /* glsl */ `
vec3 fogged(vec3 c, vec3 W){
  vec3 d = W - cameraPosition; float l = length(d); d /= max(l, .001);
  if (uSea.w > .5) { // under water every colour but the water's own is lost on the way, the least like it first
    vec3 lost = .010 + .075 * (1. - uSea.rgb / max(max(uSea.r, uSea.g), uSea.b)); float dip = max(uWater - W.y, 0.);
    return mix(c * mix(vec3(1.), uSea.rgb / max(max(uSea.r, uSea.g), uSea.b) * 1.12, .30) * exp(-(l + dip * .5) * lost) * 1.10, murk(d), 1. - exp(-pow(l * .034, 1.55)));
  }
  if (uSea.w < -.5 && W.y < uWater - .01) { // looked down upon through plain water: whatever is in it takes on its colour by itself
    float dip = uWater - W.y, y = abs(d.y), dp = dip * min((.35 + .65 * y) / max(y, .08), 1.9); vec3 thin = max((uSea.rgb - uDeep * .55) / .45, 0.); c = mix(c * mix(vec3(1.), thin * 1.5, sat(dp * .8)), mix(thin, uDeep, smoothstep(.15, 3.6, dip)) * mix(uShade, uSunCol * 1.06, .85) * uDay, 1. - exp(-dp * .38));
  }
  float thin = mix(.5, 1., exp(-max(W.y - 3., 0.) * .022));
  float f = 1. - exp(-pow(l * uFogD * thin, 1.45));
  float s = pow(max(dot(d, uSunDir), 0.), 5.);
  return mix(c, mix(uFog, uGlow, s * .7) * uDay, f);
}
// The travelling bubble leaves a bright blue-gold seam where it meets the world.
vec3 bubbled(vec3 c, vec3 W){
  if (uBubble.w < .01) return c;
  float d = abs(length(W - uBubble.xyz) - uBubble.w);
  return c + (vec3(.22, .62, 1.) * exp(-d * 3.6) * .13 + vec3(1., .72, .3) * exp(-d * 14.) * .3) * (.55 + .45 * uDay);
}
`;

export const TOON = /* glsl */ `
uniform vec4 uLamps[4];
// Two painted steps of light. Shadow is a colour, never black, and the edge between them wobbles with the brush.
vec3 toon(vec3 alb, vec3 N, vec3 V, vec3 W, float ao, float brush, float sh, float warm, float thin){
  float ndl = dot(N, uSunDir), w = (brush - .5) * .42;
  float l1 = smoothstep(-.03, .09, ndl + w), l2 = smoothstep(.40, .54, ndl + w * .8);
  float lit = l1 * sh, band = lit * (.76 + .24 * l2);
  vec3 shade = uShade * mix(vec3(1.), vec3(1.34, .92, .82), warm);
  vec3 amb = shade * (.70 + .20 * N.y + .12 * smoothstep(-.6, .1, ndl)) * mix(.5, 1., ao);
  vec3 c = alb * mix(amb, uSunCol * (1.16 + .10 * l2), band * mix(.75, 1., ao));
  c += alb * uGlow * thin * pow(max(dot(-V, uSunDir), 0.), 3.) * (.35 + .65 * sh) * .75;
  float calm = mix(1., .26, band); // a lamp tells in the shade; in full sun it only warms
  for (int i = 0; i < 4; i++) {
    vec4 L = uLamps[i];
    if (L.w > 0.) { vec3 d = L.xyz - W; float r = length(d); c += alb * vec3(1., .62, .28) * calm * L.w * smoothstep(-.3, .5, dot(N, d / r)) / (1. + r * r * .16) * smoothstep(17., 3., r); }
  }
  return (c + netted(alb, N, W, sh)) * uDay;
}
`;

/** Vertex attributes and the transform shared by the lit and the depth versions of a material. */
export const VERT = /* glsl */ `
attribute vec4 aCol, aMat;
#ifdef STATIC
attribute float aBase;
uniform float uGrow;
#endif
#ifdef USE_INSTANCING
attribute vec4 aTint;
uniform float uGrow;
#endif
#include <skinning_pars_vertex>
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec4 vCol; flat varying vec4 vMat;
#ifdef HERO
varying vec3 vRest;
#endif
#ifdef INK
uniform float uPxH, uInkW;
#ifdef FOE
uniform vec4 uWarn;
#endif
#endif
void main(){
  vec3 transformed = position, objectNormal = normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vCol = aCol; vMat = aMat;
  #ifdef LEAF
  vUv = uv;
  #else
  vUv = uv / 256.;
  #endif
  float sw = aMat.y / 255.;
  #ifdef USE_INSTANCING
    float gr = smoothstep(0., 1., sat(uGrow * 1.7 - .7 * aTint.w));
    vec4 w4 = modelMatrix * instanceMatrix * vec4(transformed * vec3(mix(.3, 1., gr), gr, mix(.3, 1., gr)), 1.);
    vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
    vCol.rgb *= aTint.rgb; vUv += 0.;
    w4.xyz += sway(w4.xyz, sw * sw * 1.3);
  #else
    vec4 w4 = modelMatrix * vec4(transformed, 1.);
    vN = normalize(mat3(modelMatrix) * objectNormal);
    #ifdef STATIC
      float gr = smoothstep(0., 1., sat(uGrow * 1.7 - .7 * fract(aBase * 7.31)));
      float foot = aBase + modelMatrix[3].y; w4.y = foot + (w4.y - foot) * gr - (1. - gr) * .7;
      w4.xyz += sway(w4.xyz, sw * sw * 1.3);
    #endif
  #endif
  #if defined(LEAF)
    // leaves shiver on their own as well
    w4.xyz += vec3(sin(uTime * 3.1 + w4.x * 3. + uv.x * 40.), sin(uTime * 2.6 + w4.z * 3.), cos(uTime * 2.9 + w4.y * 4.)) * .022 * uWind.z * step(.02, sw);
  #endif
  #ifdef NEARONLY
    float far = distance(w4.xz, cameraPosition.xz);
    float keep = 1. - smoothstep(NEARONLY * .72, NEARONLY, far + aCol.a * 6.);
    w4.y = mix(aBase - .3, w4.y, keep);
  #endif
  #ifdef HERO
  vRest = position;
  #endif
  #if defined(INK) && defined(FOE)
  float uWarnK = uWarn.a;
  #elif defined(INK)
  const float uWarnK = 0.;
  #endif
  #ifdef INK // the same body again, a hair's breadth larger and inside out: what shows is its outline
  { float d = distance(cameraPosition, w4.xyz), p = 2. * d / (projectionMatrix[1][1] * uPxH); w4.xyz += vN * min(p * uInkW * (1. + 2.4 * uWarnK), .0075 + .016 * uWarnK) * (1. - sw) * smoothstep(46., 22., d * 1.4 / projectionMatrix[1][1]); }
  #endif
  vW = w4.xyz;
  gl_Position = projectionMatrix * viewMatrix * w4;
}
`;
