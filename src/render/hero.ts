import * as THREE from 'three';
import { U } from './uniforms';
import { COMMON, FOG, SHADOW, VERT, WIND } from './glsl';
import { TABLES, toonMaterial } from './materials';

/**
 * People are drawn the way an animated film paints its cels over a painted background: flat colour with one clean
 * edge of shadow, a thin coloured outline, and a face that is drawn on, not modelled.
 */
const CEL = /* glsl */ `
uniform vec4 uLamps[4];
// kind: 0 cloth, 1 skin, 2 hair. One step of shadow with a clean edge, a second small one where the sun is square on.
vec3 cel(vec3 alb, vec3 N, vec3 V, vec3 W, float ao, float br, float sh, int kind, out float lit){
  float ndl = dot(N, uSunDir) + (br - .5) * .07, cs = smoothstep(.30, .66, sh), a = smoothstep(.0, .05, ndl - .015), hi = smoothstep(.70, .74, ndl);
  lit = a * cs;
  vec3 tint = kind == 1 ? vec3(1.24, .93, .90) : kind == 2 ? vec3(1.06, .95, 1.02) : vec3(1.06, .98, 1.01), deep = pow(max(alb, vec3(1e-4)), vec3(kind == 1 ? 1.12 : 1.13)) * 1.04;
  vec3 dark = deep * uShade * tint * ((kind == 1 ? .92 : .80) + .15 * N.y) * mix(.62, 1., smoothstep(.35, .75, ao)), light = alb * uSunCol * (1.12 + .10 * hi) * mix(.8, 1., ao);
  vec3 c = mix(dark, light, lit);
  if (kind == 1) c += alb * uSunCol * vec3(.34, .07, .02) * (1. - abs(a * 2. - 1.)) * cs; // blood in the edge of the light
  float calm = mix(1., .26, lit);
  for (int i = 0; i < 4; i++) { vec4 L = uLamps[i]; if (L.w > 0.) { vec3 d = L.xyz - W; float r = length(d); c += alb * vec3(1., .62, .28) * calm * L.w * (.25 + .75 * smoothstep(-.02, .10, dot(N, d / r))) / (1. + r * r * .16) * smoothstep(17., 3., r); } }
  return (c + netted(alb, N, W, sh)) * uDay;
}
`;
const FOLD = /* glsl */ `
uniform float uHem, uSoak; uniform vec4 uPrint;
float bnd(float x, float w, float px){ return sat(.5 + (w - abs(fract(x) - .5)) / px); }
/** What is woven into the main garment, on the body (1), the sleeves (2) and the skirt (4). Fades before it could shimmer. */
float printed(vec3 p, int tag){
  int k = int(uPrint.w); float px = max(fwidth(p.x) + fwidth(p.z), fwidth(p.y)) + .0001, s, y = p.y; if (tag == 2) s = atan(p.z, abs(p.x) - .156) * .0493; else if (tag == 4) s = atan(p.x, p.z) * .191; else s = atan(p.x, p.z) * .1337;
  if (k == 1) { vec2 q = vec2(s / .042, y / .040); float a = px / .041 * 1.4; float m = .5 * (bnd(q.x, .16, a) + bnd(q.y, .16, a)) + .42 * max(bnd(q.x + .5, .030, a), bnd(q.y + .5, .030, a)); return m * smoothstep(.55, .22, a); }
  if (k == 2) { if (tag == 4) return 0.; float a = px / .014 * 1.4; return bnd(s / .014, .11, a) * smoothstep(.8, .35, a); }
  if (k == 5) { vec2 q = vec2(s + y * .8, s - y * .8) / .050; float a = px / .050 * 1.5; return max(bnd(q.x, .022, a), bnd(q.y, .022, a)) * smoothstep(.35, .12, a); }
  float c = k == 4 ? .052 : .034; vec2 q = vec2(s, y) / c; q.x += .5 * mod(floor(q.y), 2.); vec2 i = floor(q), f = fract(q) - .5; if (tag == 1 || tag == 4) i.x = mod(i.x, floor(6.2832 * (tag == 4 ? .191 : .1337) / c + .5)); float h = hash12(i + 3.7), h2 = hash12(i + 21.3), a = px / c * 1.3; f -= (vec2(h, h2) - .5) * .5;
  if (k == 4) { if (h2 > (tag == 4 ? .72 : .38)) return 0.; float r = .05 + .11 * h * h, d = pow(pow(abs(f.x), .55) + pow(abs(f.y), .55), 1. / .55) - r * 2.1; return sat(.5 - d / a) * smoothstep(.5, .2, a); }
  float an = atan(f.y, f.x) + h * 6., d = length(f) - .125 * (.72 + .28 * cos(an * 5.)); return max(sat(.5 - d / a), .8 * sat(.5 - (abs(length(f - vec2(.10, -.15)) - .10) - .012) / a) * step(f.y, -.08)) * smoothstep(.45, .18, a);
}
float stroke(vec2 p, vec2 a, vec2 b, float bend, float w){ vec2 d = b - a, q = p - a; float h = sat(dot(q, d) / dot(d, d)); vec2 n = vec2(-d.y, d.x) * bend * 4. * h * (1. - h); return length(q - d * h - n) - w * (1. - pow(abs(h * 2. - 1.), 2.2)); }
/** A crease that starts where the cloth is held, at a, and runs out at b. */
float pull(vec2 p, vec2 a, vec2 b, float bend, float w){ vec2 d = b - a, q = p - a; float h = sat(dot(q, d) / dot(d, d)); vec2 n = vec2(-d.y, d.x) * bend * 4. * h * (1. - h); return length(q - d * h - n) - w * pow(1. - h, .8); }
/** Creases as they are inked: a few tapering strokes where the cloth is pulled, each with a wedge of shadow beside it. x: shadow, y: line. Rest pose, metres. */
vec2 creases(vec3 p, int tag){
  float d = 9., w = 0., px = max(fwidth(p.x) + fwidth(p.z), fwidth(p.y)) * .8 + .0002, sx = p.x < 0. ? -1. : 1., ax = abs(p.x), bk = p.z < 0. ? -1. : 1.;
  if (tag == 4) { // skirts and coat tails: folds that hang from the belt, and folds that rise from the hem
    float a = atan(p.x, p.z) * .15915 + .5, y0 = 1.03, L = y0 - uHem, v = (y0 - p.y) / L, R = length(p.xz);
    for (int k = 0; k < 2; k++) { float N = k == 0 ? 11. : 9., g = a * N + float(k) * .43, i = floor(g), h = hash12(vec2(mod(i, N) + 3.1, 2.7 + float(k) * 9.)), h2 = hash12(vec2(mod(i, N) + 8.3, 4.1 + float(k) * 5.)), f = (g - i - .5 - (h - .5) * .34) * 6.2832 * R / N; float e = k == 0 ? v / (.22 + .42 * h2) : (1.02 - v) / (.26 + .44 * h2);
      if (e < 1.) { float s = h > .5 ? 1. : -1., q = f * s, wd = (k == 0 ? .013 : .021) * (.6 + .8 * h2) * (1. - e) * smoothstep(-.02, .10, e + (k == 0 ? .06 : .1)); d = min(d, abs(q) - .0019 * (1. - e)); w = max(w, sat(.5 - max(-q, q - wd) / px)); } }
  } else if (tag == 2) { // sleeves
    float x = ax - .156, b = atan(p.z, x), r = .046; vec2 q = vec2(abs(b - 1.35) * r, p.y - 1.150); q.x *= sign(b - 1.35); // unrolled round the crook of the elbow
    for (int k = 0; k < 3; k++) { float h = float(k) - 1.; float t = stroke(q, vec2(-.050, h * .040 + .012), vec2(.052 - .012 * h, h * .016 - .004), .10 * h + .06, .0024); d = min(d, t); w = max(w, sat(.5 - stroke(q - vec2(0., -.0045), vec2(-.050, h * .040 + .012), vec2(.052 - .012 * h, h * .016 - .004), .10 * h + .06, .0058) / px)); }
    vec2 g = vec2((bk * atan(abs(p.z), -x)) * r, p.y); for (int k = 0; k < 2; k++) { float h = float(k), sd = bk; vec2 a = vec2(sd * .018, 1.352 + h * .016), c = vec2(sd * (.090 + h * .014), 1.368 + h * .038); float t = stroke(g, a, c, -.10 * sd, .0022); d = min(d, t); w = max(w, sat(.5 - stroke(g - vec2(0., -.004), a, c, -.10 * sd, .0052) / px)); }
  } else if (tag == 3) { // trousers: from both sides of the knee, and down from the hips
    vec2 q = vec2(ax - .092, p.y - .505); for (int k = 0; k < 4; k++) { float o = k < 2 ? 1. : -1., h = mod(float(k), 2.); vec2 a = vec2(o * .064, .020 - h * .040 + .008 * o * bk), c = vec2(o * (.004 + .012 * h), .006 - h * .012 + .010 * bk); float t = pull(q, a, c, .10 * o * (1. - 2. * h), .0070); w = max(w, sat(.5 - t / px)); d = min(d, pull(q - vec2(0., .0046), a, c, .10 * o * (1. - 2. * h), .0012)); }
    q = vec2(ax, p.y); for (int k = 0; k < 2; k++) { float h = float(k); vec2 a = vec2(.006 + h * .006, .862 - h * .032), c = vec2(.078 - h * .016, .812 - h * .050); float t = pull(q, a, c, -.08, .0062); w = max(w, sat(.5 - t / px)); d = min(d, pull(q - vec2(0., .0042), a, c, -.08, .0012)); }
  } else if (tag == 1) { // the body: in at the waist, across from the armpits
    float a = atan(p.x, p.z) * .15915 + .5, N = 12., g = a * N, i = floor(g), h = hash12(vec2(i + 5.1, 7.7)), f = (g - i - .5 - (h - .5) * .4) * 6.2832 * .115 / N, e = (p.y - 1.060) / (.045 + .060 * h);
    if (e < 1. && e > -.3) { float s = h > .5 ? 1. : -1., q = (f + e * .010 * s) * s, wd = .010 * (1. - e); d = min(d, abs(q) - .0018 * (1. - e)); w = max(w, sat(.5 - max(-q, q - wd) / px)); }
    vec2 q = vec2(ax, p.y); vec2 a1 = vec2(.128, 1.345), c1 = vec2(bk > 0. ? .070 : .052, bk > 0. ? 1.290 : 1.180); float t = stroke(q, a1, c1, bk > 0. ? -.10 : .14, .0024); d = min(d, t); w = max(w, sat(.5 - stroke(q - vec2(.0, -.005), a1, c1, bk > 0. ? -.10 : .14, .0062) / px)); a1 = vec2(.130, 1.310); c1 = vec2(.090, 1.262); d = min(d, stroke(q, a1, c1, -.12, .0020));
  } else if (tag == 5) { // boots, across the ankle
    vec2 q = vec2(atan(ax - .092, p.z + .004) * .05, p.y - .115); for (int k = 0; k < 3; k++) { float h = float(k) - 1.; vec2 a = vec2(-.050, h * .020 + .012), c = vec2(.050, h * .014 - .002 + .008 * h); float t = stroke(q, a, c, .10, .0022); d = min(d, t); w = max(w, sat(.5 - stroke(q - vec2(0., -.004), a, c, .10, .005) / px)); }
  }
  return vec2(w, sat(.5 - d / px) * smoothstep(.0065, .0018, px));
}
`;
const FACE = /* glsl */ `
uniform vec4 uF0, uEye, uEye2, uLid, uBrow, uMouth, uGaze, uMark; uniform vec3 uIrisA, uIrisB, uLash, uBrowC, uLip, uPaintC; uniform mat3 uHeadR;
float cv(float d, float px){ return sat(.5 - d / px); }
float seg(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 q = p - a, d = b - a; float h = sat(dot(q, d) / dot(d, d)); return length(q - d * h) - mix(r0, r1, h); }
float ell(vec2 p, vec2 c, vec2 r){ return (length((p - c) / r) - 1.) * min(r.x, r.y); }
float arcU(float t){ t = clamp(t, -1., 1.); t -= uLid.w * (1. - t * t); return pow(max(1. - pow(abs(t), 2.3), 0.), .60); }
float arcD(float t){ t = clamp(t, -1., 1.); return pow(max(1. - pow(abs(t), 2.6), 0.), .8); }
float shutLine(float t){ return mix(-uEye.z * .6 * arcD(t), uEye.y * .62 * arcU(t) - .055, smoothstep(.35, .7, uLid.z)); }
/** Where the upper lid is at t (-1 at the nose, 1 at the temple): anger presses the inner end down, sorrow the outer. */
float lidU(float t, float open){ float q = clamp(t, -1., 1.), u = uEye.y * arcU(t); u -= max(uBrow.y, 0.) * .06 * (1. - q) + max(-uBrow.y, 0.) * .045 * (1. + q); return mix(shutLine(t), max(u, -uEye.z * .4 * arcD(t)), open); }
/** One eyebrow: a single stroke, blunt at the nose and drawn out to nothing at the temple. */
float browD(vec2 p){ float hw = uEye.x, bx = (abs(p.x) - uEye.w + .015) / (hw * 1.16), q = clamp(bx, -1., 1.), by = uBrow.w + uBrow.x * .08 + uBrow.y * .10 * bx + .045 * (1. - q * q), bt = uBrow.z * mix(1., .10, smoothstep(-.35, 1., bx)) * mix(.35, 1., smoothstep(-1., -.62, bx)); return max(abs(p.y - by) - bt, (abs(bx) - 1.) * hw); }
/** The upper lashes: a heavy line that thickens outwards, runs down the outer corner and ends in a few points. e: from the middle of the eye, x towards the temple. */
float lashD(vec2 e, float open, float u1, out float th){
  float hw = uEye.x, t = e.x / hw, past = max(t - 1., 0.), k = uEye2.y;
  th = hw * mix(.045, .185, smoothstep(-1.08, -.10, t)) * mix(1., .78, smoothstep(.35, 1., t)) * k * mix(.62, 1., open) * (1. - sat(past / .34)); float ly = u1 + past * hw * mix(-.35, .30, open);
  float d = max(max(ly - .011 - e.y, e.y - ly - th), max(-1.04 - t, t - 1.34) * hw);
  float up = max(uEye.y * open, .02), y = e.y / (e.y > 0. ? up : uEye.z), xo = hw * (y > 0. ? pow(max(1. - pow(min(y, 1.), 1.7), 0.), .43) : pow(max(1. - pow(min(-y, 1.), 1.25), 0.), .38)), ws = .046 * k * smoothstep(-.86, .30, y) * smoothstep(.12, .45, open);
  d = min(d, max(abs(e.x - xo - ws * .3) - ws * .62, max(e.y - up * .75, -uEye.z * .86 - e.y)));
  if (k > .92) { float w = mix(-.35, 1., open); vec2 a = vec2(hw * .93, lidU(.93, open) + .012), b = vec2(hw * .72, lidU(.72, open) + .036), c = vec2(hw * .46, lidU(.46, open) + .050); d = min(d, min(seg(e, a, a + vec2(.080, .034 * w), .016, .0006), min(seg(e, b, b + vec2(.066, .056 * w), .013, .0006), seg(e, c, c + vec2(.040, .050 * w), .010, .0006)))); a = vec2(-hw * .86, lidU(-.86, open) + .004); d = min(d, seg(e, a, a + vec2(-.050, -.012 * w), .008, .0006)); }
  return d;
}
/** Everything on a face, in units of ten centimetres from the middle of the eye line. Vh, Sh: eye and sun as the head sees them; own: how far it keeps its own colour whatever the light. */
vec3 drawFace(vec3 alb, vec2 p, vec3 Vh, vec3 Sh, out float own){
  float px = max(fwidth(p.x), fwidth(p.y)) * 1.15 + .0004, s = p.x < 0. ? -1. : 1., ax = abs(p.x), sd = mix(-1., 1., smoothstep(-.12, .12, Sh.x)); own = 0.;
  vec3 crease = alb * vec3(.50, .27, .26), mauve = alb * vec3(.84, .62, .64);
  // ---- cheeks, freckles, paint, years
  vec2 ck = (vec2(ax, p.y) - vec2(.625, -.33)) / vec2(.27, .125); alb = mix(alb, alb * vec3(1.05, .72, .62) + vec3(.03, .004, 0.), uMark.x * exp(-dot(ck, ck) * 1.3) * .85);
  if (uMark.x > .5) { float d = 9.; for (int i = 0; i < 3; i++) { vec2 q = vec2(ax - .535 - float(i) * .085, p.y + .335 - float(i) * .006); d = min(d, seg(q, vec2(-.020, -.036), vec2(.020, .036), .0055, .0030)); } alb = mix(alb, alb * vec3(.92, .46, .42), cv(d, px) * smoothstep(.5, .85, uMark.x) * .8); }
  { float z = p.x * 2.35 + .22, w = abs(fract(z) - .5) * 2., f = uEye2.w - .02 + .15 * w * (.6 + .5 * sin(floor(z) * 2.7)) + .10 * p.x * p.x; alb = mix(alb, alb * vec3(.87, .67, .69), cv(f - p.y, px) * step(.01, uEye2.w)); } // the fringe throws a shadow, point by point
  if (uMark.y > 0.) { vec2 g = p * 15., i = floor(g), f = fract(g) - .5; float h = hash12(i + 7.), r = .10 + .14 * hash12(i + 31.); vec2 o = vec2(hash12(i + 3.), hash12(i + 11.)) * .5 - .25; float z = exp(-pow((ax - .42) / .30, 2.) - pow((p.y + .32) / .13, 2.)); alb = mix(alb, alb * vec3(.80, .56, .44), step(1. - .62 * z, h) * cv((length(f - o) - r) / 15., px) * uMark.y); }
  if (uMark.w > .5 && uMark.w < 1.5) { float d = min(seg(vec2(ax, p.y), vec2(.53, -.37), vec2(.90, -.28), .022, .010), seg(vec2(ax, p.y), vec2(.55, -.48), vec2(.84, -.41), .020, .008)); alb = mix(alb, uPaintC, cv(d, px) * .88); }
  else if (uMark.w > 1.5 && uMark.w < 2.5) { float d = min(seg(p, vec2(-.13, -.31), vec2(.13, -.31), .020, .020), length(p - vec2(0., .74)) - .045); alb = mix(alb, uPaintC, cv(d, px) * .85); }
  else if (uMark.w > 2.5) { float d = min(seg(p, vec2(.62, -.42), vec2(.86, -.33), .035, .012), seg(p, vec2(.66, -.50), vec2(.80, -.46), .018, .008)); alb = mix(alb, uPaintC, cv(d, px) * .55); }
  float hw = uEye.x; vec2 e = vec2(ax - uEye.w, p.y); e.y -= uEye2.x * e.x; float t = e.x / hw, open = s > 0. ? uLid.x : uLid.y, u1 = lidU(t, open), lo = -uEye.z * arcD(t) * (1. - .6 * uLid.z), l1 = mix(shutLine(t), lo, smoothstep(0., .22, open)); u1 = max(u1, l1);
  if (uMark.z > 0.) { vec2 q = vec2(ax, p.y); float o = uEye.w + hw, d = min(seg(q, vec2(.19, -.52), vec2(.27, -.76), .005, .002), min(seg(q, vec2(o + .09, -.02), vec2(o + .17, .02), .005, .001), seg(q, vec2(o + .08, -.08), vec2(o + .17, -.09), .005, .001))); d = min(d, max(abs(e.y + uEye.z + .065 - .05 * t * t) - .0035, (abs(t) - .62) * hw)); alb = mix(alb, crease, cv(d, px) * .62 * uMark.z); }
  // ---- nose: a light on the sunny side, one short stroke on the other
  { vec2 q = p - vec2(0., uF0.z); alb = mix(alb, min(alb * 1.10 + .05, vec3(1.02)), cv(ell(q, vec2(sd * .046, .040), vec2(.030, .064)), px * 1.6) * .85); alb = mix(alb, crease, cv(seg(q, vec2(-sd * .014, .062), vec2(-sd * .022, -.004), .0016, .0070), px) * .92); alb = mix(alb, mauve, cv(ell(q, vec2(-sd * .010, -.030), vec2(.034, .009)), px * 1.4) * .8); }
  // ---- mouth
  float mx = p.x / uMouth.y, m2 = min(mx * mx, 1.), y0 = uF0.w, my = y0 + uMouth.z * .062 * (m2 - .42), mo = uMouth.x, side = (abs(mx) - 1.) * uMouth.y;
  alb = mix(alb, mauve, cv(ell(p, vec2(0., y0 - mo * .17 - .080), vec2(.052, .0075)), px * 1.6) * .75);
  if (mo > .03) {
    float top = my + .022 * mo * (1. - m2), bot = my - mo * .185 * pow(max(1. - m2, 0.), mix(.85, .5, uMouth.w)), d = max(max(p.y - top, bot - p.y), side), b0 = y0 - uMouth.z * .026 - mo * .185;
    vec3 in_ = mix(vec3(.20, .030, .040), vec3(.96, .40, .33), cv(ell(p, vec2(sd * -.012, b0 - .006), vec2(uMouth.y * .84, .045 + .095 * mo)), px)); in_ = mix(in_, vec3(.97, .95, .93), cv(max(top - .034 * smoothstep(.12, .45, mo) - p.y, (abs(mx) - .84) * uMouth.y), px) * smoothstep(.1, .3, mo));
    float k = cv(d, px); alb = mix(alb, uLip, cv(d - .0085 * (.35 + .65 * step(p.y, my)) - .004 * abs(mx), px)); alb = mix(alb, in_, k); own = max(own, k * .55);
  } else { float d = max(abs(p.y - my) - (.0080 * (1. - .75 * m2) + .0014) * smoothstep(.0, .10, abs(mx + sd * .34)), side); alb = mix(alb, uLip, cv(d, px)); d = length(vec2(ax - uMouth.y, p.y - y0 - uMouth.z * .062 * .58)) - .0085; alb = mix(alb, uLip, cv(d, px) * .8); }
  // ---- eyes: dark above, a bowl of light below, and the window of the sky in the upper corner
  float wh = cv(max(max(e.y - u1, l1 - e.y), (abs(t) - 1.) * hw), px) * smoothstep(.02, .08, open); vec2 ri = vec2(uEye.x * .670, (uEye.y + uEye.z) * .570) * uEye2.z * uGaze.z, c = vec2(-.014 + s * uGaze.x * .085, (uEye.y - uEye.z) * .5 - .004 + uGaze.y * .055); { vec2 pr = Vh.xy / max(Vh.z, .3) * .038; c += vec2(s * pr.x, pr.y); }
  vec2 d = (vec2(e.x, p.y) - c) / ri;
  if (wh > 0.) {
    float r = length(d), ny = d.y, q = ri.x * .5; vec2 g = vec2(d.x * s * sd, d.y); vec3 deep = uIrisB * .34, mid = mix(uIrisB, uIrisA, .30);
    vec3 ir = mix(mid, deep, smoothstep(-.34, .42, ny)); float an = atan(d.x, -ny);
    ir = mix(ir, mix(mid, uIrisA, .82), cv((length((d - vec2(0., -.26)) / vec2(.70, .60)) - 1.) * q, px) * smoothstep(.16, .02, ny + .10 * d.x * d.x));
    ir = mix(ir, uIrisA * 1.28 + .035, cv((length((d - vec2(0., -.58)) / vec2(.52, .27)) - 1.) * q * .5, px * 1.5) * .9);
    ir *= 1. + .075 * sin(an * 11. + sin(an * 5.) * 2.) * smoothstep(.30, .55, r) * smoothstep(.92, .72, r) * smoothstep(.35, -.2, ny);
    ir = mix(ir, uIrisB * .07, cv((length((d - vec2(0., .02)) / vec2(.27, .35)) - 1.) * q * .55, px)); ir = mix(ir, uIrisB * .16, cv((.875 - r) * ri.x, px * 1.4)); // pupil and rim
    vec3 ec = mix(vec3(.985, .965, .955), ir, cv((r - 1.) * ri.x, px)); ec *= mix(vec3(1.), vec3(.66, .60, .76), cv(u1 - e.y - .050 * open, px * 1.3) * .9);
    float hl = cv((length((g - vec2(.44, .40)) / (vec2(.33, .35) * uGaze.w)) - 1.) * q * .66, px); hl = max(hl, .85 * cv((length((g - vec2(.05, .36)) / (vec2(.105, .11) * uGaze.w)) - 1.) * q * .2, px)); hl = max(hl, .65 * cv((length((g - vec2(-.50, -.42)) / (vec2(.13, .12) * uGaze.w)) - 1.) * q * .25, px)); ec = mix(ec, vec3(1.10), hl);
    alb = mix(alb, ec, wh); own = mix(own, .74 + .26 * hl, wh);
  }
  // ---- lids, lashes, brows
  float th, dl = lashD(e, open, u1, th), cy = u1 + th + .030 + .030 * open - .018 * t, on = smoothstep(.2, .6, open);
  { float w = max(max(e.y - cy, u1 + th * .5 - e.y), max(-1.02 - t, t + .30) * hw); alb = mix(alb, mauve, cv(w, px) * on * .9 * smoothstep(-.28, -.62, t)); }
  alb = mix(alb, crease, cv(max(abs(e.y - cy) - .0056 * smoothstep(1.02, .1, abs(t - .05)), max(-.90 - t, t - .98) * hw), px) * .85 * on);
  { float w = max(abs(e.y - l1 + .003) - .0052 * smoothstep(.1, .75, t), (abs(t) - 1.0) * hw), f = max(abs(e.y - l1) - .0060, (abs(d.x) - .66) * ri.x); vec2 a = vec2(hw * .52, -uEye.z * arcD(.52) - .012), b = vec2(hw * .72, -uEye.z * arcD(.72) - .010); w = min(w, min(seg(e, a, a + vec2(.012, -.024), .0048, .0008), seg(e, b, b + vec2(.018, -.020), .0048, .0008))); alb = mix(alb, uLash, cv(w, px) * smoothstep(.1, .4, t) * on * .85); alb = mix(alb, uLash, cv(f, px) * on * .8); }
  alb = mix(alb, uLash, cv(dl, px)); own = mix(own, .30, cv(dl, px));
  if (uEye2.y > .92) alb = mix(alb, mix(crease, alb, .3), cv(seg(e, vec2(-hw * .10, u1 + th * .62), vec2(hw * .24, u1 + th * .66), .0040, .0016), px) * on * .9); // a gap in the lashes
  alb = mix(alb, uBrowC, cv(browD(p), px));
  return alb;
}
`;
/** Seven's face: a glass front with the features glowing behind it. Units of ten centimetres from its middle. */
const SCREEN = /* glsl */ `
uniform vec4 uS0, uS1, uS2; uniform vec3 uIrisA, uIrisB; uniform mat3 uHeadR;
float cv(float d, float px){ return sat(.5 - d / px); }
float seg(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 q = p - a, d = b - a; float h = sat(dot(q, d) / dot(d, d)); return length(q - d * h) - mix(r0, r1, h); }
float bow(vec2 p, float w, float h, float th){ float t = clamp(p.x / w, -1., 1.), y = h * (1. - t * t); return length(vec2(p.x - t * w, p.y - y)) * 1. - th * (1. - .35 * t * t); }
/** rgb: light it gives, a: how much of the glass it covers. */
vec4 drawScreen(vec2 p, vec3 Vh){
  p += Vh.xy / max(Vh.z, .35) * .05; float px = max(fwidth(p.x), fwidth(p.y)) * 1.2 + .0004, s = p.x < 0. ? -1. : 1., ax = abs(p.x), cover = 0.; vec3 c = vec3(0.);
  float open = s > 0. ? uS0.x : uS0.y; vec2 e = vec2(ax - .70, p.y - .16), g = vec2(s * uS1.x * .10, uS1.y * .07); e -= g; vec2 wh = vec2(.335, .46);
  float shape = pow(pow(abs(e.x / wh.x), 2.35) + pow(abs(e.y / wh.y), 2.35), 1. / 2.35), lid = wh.y * mix(-1., 1.05, smoothstep(.12, 1., open)) - max(uS1.w, 0.) * .20 * (1. - e.x / wh.x) - max(-uS1.w, 0.) * .15 * (1. + e.x / wh.x), d = max((shape - 1.) * wh.x, e.y - lid), on = smoothstep(.16, .30, open);
  float halo = exp(-max(d, 0.) * 5.5) * .34 * on;
  if (on > 0.) {
    float k = cv(d, px) * on, v = sat(e.y / wh.y * .5 + .5); vec3 ir = mix(uIrisA, uIrisB, smoothstep(.18, .92, v)); vec2 q = e - vec2(s * uS1.x * .05, .02 + uS1.y * .04);
    ir = mix(ir, uIrisB * .16, cv((length(q / (wh * vec2(.46, .48) * uS2.w)) - 1.) * .15, px)); ir += uIrisA * .5 * smoothstep(.45, .95, -e.y / wh.y); ir = mix(ir, uIrisB * .5, smoothstep(.86, 1., shape) * .6);
    float hl = cv((length((e - vec2(-.115 * s, .17)) / vec2(.105, .125)) - 1.) * .11, px); hl = max(hl, .9 * cv((length((e - vec2(.125 * s, -.20)) / vec2(.055, .06)) - 1.) * .055, px)); ir = mix(ir, vec3(1.15), hl); c = mix(c, ir, k); cover = max(cover, k);
  }
  { float w = .33, a = mix(bow(vec2(e.x, e.y + .08), w, -.14, .036), bow(vec2(e.x, e.y + .06), w, .24, .050), smoothstep(.4, .6, uS0.z)), k = cv(a, px) * (1. - on); c = mix(c, uIrisA * 1.1, k); cover = max(cover, k); halo = max(halo, exp(-max(a, 0.) * 7.) * .3 * (1. - on)); }
  { vec2 b = vec2(ax - .70, p.y - .82 - uS1.z * .10 - uS1.y * .04); b.y -= uS1.w * .32 * b.x; float a = seg(b, vec2(-.20, -.02), vec2(.22, .02), .034, .016), k = cv(a, px) * .8; c = mix(c, uIrisA, k); cover = max(cover, k); }
  { float bl = uS2.x, a = 9.; for (int i = 0; i < 3; i++) { vec2 q = vec2(ax - 1.13 - float(i) * .105, p.y + .42); a = min(a, seg(q, vec2(-.030, -.075), vec2(.030, .075), .018, .018)); } float k = cv(a, px) * bl; c = mix(c, vec3(1., .50, .52), k); cover = max(cover, k); vec2 q = (vec2(ax, p.y) - vec2(1.22, -.42)) / vec2(.32, .18); c += vec3(1., .36, .38) * .22 * bl * exp(-dot(q, q) * 1.5); }
  { float mo = uS0.w, w = uS2.z, a = bow(vec2(p.x, p.y + .52), w, -uS2.y * .11, .030), k = cv(a, px) * (1. - smoothstep(.04, .12, mo)); c = mix(c, uIrisA, k); cover = max(cover, k);
    vec2 q = vec2(p.x, p.y + .53); float t = clamp(q.x / w, -1., 1.), top = .035 - uS2.y * .06 * (1. - t * t) , bot = -mo * .34 * pow(max(1. - t * t, 0.), .62), m = max(max(q.y - top, bot - q.y), (abs(q.x) - w)); k = cv(m, px) * smoothstep(.04, .12, mo); vec3 in_ = mix(uIrisB * .55, vec3(1., .46, .44), cv((length((q - vec2(0., bot * .95 + .0)) / vec2(w * .72, .10 + .05 * mo)) - 1.) * .1, px)); in_ = mix(in_, uIrisA, cv(abs(m) - .022, px)); c = mix(c, in_, k); cover = max(cover, k); k = cv(abs(m) - .024, px) * smoothstep(.04, .12, mo); c = mix(c, uIrisA, k); cover = max(cover, k); }
  c += uIrisB * halo * (1. - cover); c *= 1. - .07 * step(.5, fract(p.y * 17.)); return vec4(c, max(cover, halo));
}
`;
/** What fish wear. Everything is measured in body lengths from the middle of the fish, snout at z = .5, so that a pattern fits whatever the size. */
const SCALY = /* glsl */ `
uniform float uLen; uniform vec4 uPat[6], uPatC[6], uGill, uLips, uHemC;
float soft(float d, float px){ return sat(.5 + d / px); }
vec3 scaly(vec3 alb, vec3 p, int tag, vec2 uv, out float lum){
  lum = 0.;
  #ifdef JELLY
  return alb;
  #endif
  p /= uLen; if (tag == 3 || tag == 6) return alb; vec2 q = p.zy, fw = fwidth(q); float px = max(max(fw.x, fw.y), .0004) * .9;
  if (tag == 2 || tag > 3) { // a fin: its rays, and a hem
    float k = 1. - abs(uv.y * 2. - 1.), w = max(fwidth(uv.x), .001), r = abs(fract(uv.x) - .5);
    alb *= 1. - .38 * soft(.12 - r, w) * smoothstep(.9, .25, w) * smoothstep(.0, .25, k); alb *= mix(.80, 1.12, k);
    return mix(alb, uHemC.rgb, soft(k - .80, max(fwidth(k), .01)) * uHemC.a);
  }
  for (int i = 0; i < 6; i++) {
    vec4 P = uPat[i]; int k = int(P.x + .5); if (k == 0) break; float m = 0., big = px * P.y;
    if (k == 1) { float x = q.x * P.y + P.w, h = hash12(vec2(floor(x), 4.7)); m = soft(P.z * (.7 + .5 * h) * .5 - abs(fract(x + sin(q.y * 26. + h * 6.) * .07) - .5), big) * smoothstep(-.10, -.02, q.y + .06 * h); } // bars across
    else if (k == 2) { vec2 c = q * P.y + step(0., p.x) * 7.3, i2 = floor(c), f = fract(c) - .5; float h = hash12(i2 + 3.1), h2 = hash12(i2 + 9.7); f -= (vec2(h, h2) - .5) * .5; m = soft(P.z * (.55 + .8 * h2) - length(f), big) * step(P.w, q.y + (h - .5) * .04) * smoothstep(.8, .3, big); } // spots
    else if (k == 3) m = soft(P.z * (.55 + .45 * smoothstep(-.34, .1, q.x)) - abs(q.y - P.y - P.w * sin(q.x * 11.)), px); // a stripe along the side
    else if (k == 4) { vec2 c = vec2(q.y, -q.x) * P.y; c.x += .5 * mod(floor(c.y), 2.); float d = length(vec2(fract(c.x) - .5, fract(c.y))) - .60; m = max(soft(P.z - abs(d), big), .45 * soft(-d - .30, big * 2.)) * smoothstep(.55, .16, big) * smoothstep(P.w, P.w - .06, q.x); } // scales, one over the other
    else if (k == 5) { float n = texture2D(uPaint, q * P.y + P.w + vec2(0., step(0., p.x) * .13)).r; m = smoothstep(P.z, P.z + .035, n); } // patches
    else if (k == 6) { float x = q.y * P.y + sin(q.x * 14. + P.w) * .32; m = soft(P.z * .5 - abs(fract(x) - .5), big) * smoothstep(.8, .3, big); } // lines along
    else if (k == 7) m = soft(P.z - abs(q.x - P.y - P.w * q.y * q.y * 6.), px); // one bar, where it is wanted
    else if (k == 8) { vec2 c = vec2(q.x * P.y, 0.); m = soft(P.z - length(vec2((fract(c.x) - .5) / P.y, q.y - P.w - .02 * sin(q.x * 6.))), px); lum = max(lum, m * uPatC[i].a); } // lamps along the side
    else if (k == 9) m = smoothstep(P.y, P.y + P.z, q.x * P.w); // everything in front of a line, or behind it
    else if (k == 10) { float R = length(q), a = atan(q.y, q.x) / 6.28318 * P.y + R * P.w + sin(R * 34.) * .10; m = soft(P.z * .5 - abs(fract(a) - .5), px * P.y / (6.28318 * max(R, .02))) * smoothstep(.03, .10, R); } // rays round a shell
    else if (k == 11) { vec2 h = vec2(abs(p.x), p.z) * P.y, s = vec2(1., 1.732); vec4 c = floor(vec4(h, h - vec2(.5, .866)) / s.xyxy) + .5; vec4 t = vec4(h - c.xy * s, h - (c.zw + .5) * s); vec2 e = abs(dot(t.xy, t.xy) < dot(t.zw, t.zw) ? t.xy : t.zw); m = soft(max(dot(e, s * .5), e.x) - .5 + P.z, big) * step(P.w, q.y); } // plates of a shell, from above
    else if (k == 12) m = soft(P.w * (1. + .5 * (texture2D(uPaint, p.xz * 1.3).r - .5)) - length((vec2(abs(p.x), p.z) - P.yz) * vec2(1.35, 1.)), px * 1.5) * step(0., p.y); // a mark on each shoulder
    alb = mix(alb, uPatC[i].rgb, m * min(uPatC[i].a, 1.));
  }
  if (uGill.w > 0.) { vec2 g = (q - uGill.xy) * vec2(1., .72); alb *= 1. - .46 * uGill.w * soft(.0042 - abs(length(g) - uGill.z), px) * smoothstep(.0, -.5, g.x / uGill.z); }
  if (uLips.z > 0.) { float x = .5 - q.x, y = uLips.y + uLips.w * x * x; alb *= 1. - .62 * soft(.0040 * (1. - .5 * x / uLips.z) - abs(q.y - y), px) * step(x, uLips.z); }
  return alb;
}
`;
/** Whoever sits on it, or stands behind it, can be seen through it. */
const VEIL = /* glsl */ `
uniform vec4 uVeil;
float veil(vec3 w){
  if (uVeil.w <= 0. || uClip > -900.) return 1.; vec3 a = uVeil.xyz - cameraPosition, q = w - cameraPosition; float L = length(a); a /= max(L, .01); float s = dot(q, a), r = s / max(L, .01) * uVeil.w + .1;
  return s > L - 1.3 || s < 0. ? 1. : smoothstep(.62, 1., length(q - a * s) / r);
}
`;
const FRAG = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec4 vCol; varying vec3 vRest; flat varying vec4 vMat;
#ifdef GHOST
uniform float uAlpha;
#endif
#ifdef FOE
uniform vec4 uFlash; uniform float uGone, uCharge, uNear;
${VEIL}#endif
void main(){
  if (vW.y < uClip) discard;
  #ifdef FOE
  if (uNear > 0.) { float nr = distance(cameraPosition, vW) / uNear; if (nr < 1. && hash12(floor(gl_FragCoord.xy)) > smoothstep(.35, 1., nr)) discard; }
  if (uVeil.w > 0. && hash12(floor(gl_FragCoord.xy) + .5) > veil(vW)) discard;
  float gone = 0.; if (uGone > 0.) { gone = hash12(floor(vRest.xy * 46.) + floor(vRest.z * 46.) * 17.) * .72 + .28 * texture2D(uPaint, vRest.xy * .7 + vRest.z).r; if (gone < uGone * 1.05) discard; }
  #endif
  vec3 V = normalize(cameraPosition - vW), N = normalize(vN), alb = vCol.rgb * vCol.rgb; if (!gl_FrontFacing) N = -N; float cut = 0., gloss = 0.;
  int id = int(vMat.x + .5); vec4 A = MA[id], B = MB[id]; bool face = id == 24; int kind = id == 14 || face ? 1 : id == 25 ? 2 : 0;
  vec4 pt = texture2D(uPaint, vUv * A.xy); float br = mix(pt.r, pt.b, B.y), own = 0., lit, al = 1.;
  if (kind == 2) { // hair: each lock is a handful of strands, some in shadow, some catching the light, with a thin line here and there between them
    float x = cos(vUv.x * 6.28318), id2 = floor(vUv.x + .002), w = fwidth(x) * 2.6 + .001, q = (x * .5 + .5) * 5.2, k = floor(q), f = q - k - .5, t = vUv.y; vec2 s0 = vec2(k + id2 * 7., id2 * 1.7);
    float h1 = hash12(s0 + 1.3), h2 = hash12(s0 + 5.9), h3 = hash12(s0 + 9.1), h4 = hash12(s0 + 14.7), near = smoothstep(.95, .30, w);
    float ts = .55 * h2 - .16, te = .52 + .56 * h3, L = smoothstep(ts, ts + .16, t) * smoothstep(te, te - .34, t), ln = sat(.5 - (abs(f - (h1 - .5) * .5) - (.030 + .034 * h2) * L) / w) * step(.03, L) * step(.30, h4);
    float t2 = .24 + .50 * h1; cut = step(.60, h3) * sat(.5 - (abs(f - .1) - .46 * (1. - t / t2)) / w) * step(t, t2); t2 = .58 + .3 * h2; cut = max(cut, step(.80, h1) * sat(.5 - (abs(f + .1) - .40 * (1. - (1. - t) / (1. - t2))) / w) * step(t2, t)) * mix(.45, 1., near);
    cut *= 1. - .5 * smoothstep(.45, .80, min(alb.r, alb.b)); br = .5 + (h1 - .5) * 2.4 * near;
    float q0 = dot(N, normalize(V + vec3(0., .74, 0.) + uSunDir * .25)), ce = .940 + (h2 - .5) * .034, hf = .012 + .026 * h4, z = (q0 - ce) / hf, tp = 1. - z * z;
    gloss = step(.36, h3) * step(.0, tp) * sat(.5 - (abs(f - (h4 - .5) * .3) - (.10 + .20 * h1) * sqrt(max(tp, 0.))) / w) * near + (1. - near) * .42 * smoothstep(.915, .94, q0) * (1. - smoothstep(.955, .975, q0));
    alb *= mix(vec3(1.), vec3(.40, .27, .30), ln * near * .82); alb *= 1. + (h4 - .5) * .12 * near;
  } else alb *= 1. + (br - .5) * A.z * (kind == 0 ? .62 : .5);
  #ifdef FACED
  { int tag = int(vMat.w + .5); if (tag > 0 && tag < 9) { vec2 cr = creases(vRest, tag); cut = cr.x; alb *= mix(vec3(1.), vec3(.50, .43, .50), cr.y * .8); if (uPrint.w > .5 && tag != 3 && tag != 5) alb = mix(alb, uPrint.rgb, printed(vRest, tag) * fract(uPrint.w) * 1.02); } }
  if (uSoak > .01) alb = mix(alb, alb * (kind == 1 ? vec3(.97) : vec3(.60, .64, .72)), uSoak * (.75 + .25 * smoothstep(.35, .65, pt.g)));
  if (kind == 2) { // brows and lashes stay readable through the fringe
    vec3 Vh = uHeadR * V; float dz = vRest.z - .98 / uF0.x; if (Vh.z > .35 && dz > 0.) { vec2 p = (vRest.xy - Vh.xy / Vh.z * dz - vec2(0., uF0.y)) * uF0.x; float px = max(fwidth(p.x), fwidth(p.y)) * 1.15 + .0004, hw = uEye.x; vec2 e = vec2(abs(p.x) - uEye.w, p.y); e.y -= uEye2.x * e.x; float o = p.x > 0. ? uLid.x : uLid.y, th; if (abs(p.x) < 1. && abs(p.y) < .8) { alb = mix(alb, uBrowC * .8, cv(browD(p), px) * .62); alb = mix(alb, uLash, cv(lashD(e, o, lidU(e.x / hw, o), th), px) * .42); } }
  }
  if (face) { vec2 p = vec2(vRest.x, vRest.y - uF0.y) * uF0.x; if (vRest.z > .02) alb = drawFace(alb, p, uHeadR * V, uHeadR * uSunDir, own); }
  #endif
  #ifdef SCREEN
  vec4 lamp = vec4(0.); if (face) { alb = mix(vec3(.030, .075, .105), vec3(.055, .15, .19), sat(vRest.y * 4. + .5)); kind = 0; lamp = drawScreen((vRest.xy - uS1.xy * 0.) * 10., uHeadR * V); }
  #endif
  // the sun's own shadow map is coarse beside a nose: ask it a little way out from the face
  #ifdef SCALY
  float lum; alb = scaly(alb, vRest, int(vMat.w + .5), vUv, lum);
  #endif
  float sh = sunShadow(vW + (face ? uSunDir * .15 + N * .03 : N * .012), N, .5);
  vec3 c = cel(alb, N, V, vW, vCol.a, br, sh * (1. - cut), kind, lit);
  if (gloss > 0.) c += gloss * mix(alb * 1.55, vec3(1., .95, .86), .58) * uDay * mix(uShade * .34, uSunCol * .72, lit);
  float rim = smoothstep(.64, .72, 1. - sat(dot(N, V))) * smoothstep(-.5, .35, dot(N, uSunDir) + .5 * dot(-V, uSunDir));
  c += rim * mix(uSky, uGlow, sat(dot(-V, uSunDir) * .5 + .5)) * (.35 + alb) * (.20 + .45 * sh) * (kind == 2 ? .80 : kind == 1 ? .30 : .60) * uDay * vCol.a * (1. - own);
  if (A.w > .75) { // brass and glass: polished bands
    vec3 R = reflect(-V, N); float h = R.y * .5 + .5 + (br - .5) * .06; vec3 dk = alb * mix(uShade, vec3(.62, .42, .30), id == 10 ? 1. : 0.) * .62, lt = mix(alb, vec3(1., .97, .86), .62) * 1.25 * mix(uShade, uSunCol, .3 + .7 * sh);
    vec3 m = mix(dk, alb * mix(uShade, uSunCol, .35 + .65 * sh) * 1.05, smoothstep(.42, .45, h)); m = mix(m, lt, smoothstep(.62, .635, h) * (1. - smoothstep(.755, .77, h)) * .9 + smoothstep(.88, .895, h) * .45); c = mix(c, m * uDay, id == 10 ? .9 : .55);
  }
  float sp = pow(max(dot(N, normalize(V + uSunDir)), 0.), mix(12., 90., A.w)); c += smoothstep(.50, .56, sp) * A.w * (id == 3 ? .30 : 1.) * uSunCol * sh * .55 * uDay * step(.02, A.w);
  #ifdef FACED
  if (uSoak > .01 && !face) { float g = max(dot(N, normalize(V + uSunDir + vec3(0., .4, 0.))), 0.) + (pt.g - .5) * .10; c += smoothstep(.945, .955, g) * (.10 + .26 * sh) * uSoak * mix(uSky, uSunCol, sh) * uDay; }
  #endif
  c = mix(c, alb * uDay * mix(uShade * 1.22, uSunCol * 1.10, .30 + .62 * lit), own);
  float emit = vMat.z / 255.;
  #ifdef FOE
  if (B.w > .2) { float bk = smoothstep(-.05, .55, -dot(N, uSunDir)); if (bk > 0.) c += alb * B.w * 2. * bk * (.50 + .75 * pow(sat(dot(-V, uSunDir)), 3.)) * sunShadow(vW + uSunDir * .35, uSunDir, .5) * uSunCol * uDay + alb * B.w * .55 * bk * uGlow * uDay; } // thin things, with the light behind them
  emit *= uCharge;
  #endif
  #ifdef SCALY
  emit = max(emit, lum);
  #endif
  c = mix(c, alb * (1. + emit * 2.2) * (.9 + .2 * br), sat(emit * 1.4));
  #ifdef JELLY // hardly there at all, except where one looks along the skin
  { float e = 1. - abs(dot(N, V)); al = vMat.w > 3.5 ? .92 : vMat.w > 1.5 ? .62 : mix(.34, .95, smoothstep(.30, .92, e)); c += alb * (.20 + .9 * smoothstep(.62, .80, e)) * mix(uShade, uSunCol, .5) * uDay; }
  #endif
  #ifdef SCREEN
  if (face) { vec3 R = reflect(-V, N); float z = R.x * .8 + R.y, b = smoothstep(.62, .66, z) * (1. - smoothstep(.80, .84, z)) + .5 * smoothstep(.89, .91, z) * (1. - smoothstep(.94, .96, z)); c += b * vec3(.75, .92, 1.) * .16 * uDay; c = c * (1. - lamp.a) + lamp.rgb * (.94 + .22 * lamp.a); }
  #endif
  #ifdef FOE
  c = mix(c, uFlash.rgb * (1.1 + .5 * smoothstep(.35, .8, 1. - sat(dot(N, V)))), uFlash.a); if (uGone > 0.) c += vec3(1.5, 1.05, .55) * smoothstep(.10, .0, gone - uGone * 1.05) * step(.02, uGone);
  #endif
  c = bubbled(fogged(c, vW), vW);
  #ifdef GHOST
  al *= uAlpha;
  #endif
  gl_FragColor = vec4(c, al);
}
`;
const INK = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec4 vCol; flat varying vec4 vMat;
#ifdef FOE
varying vec3 vRest; uniform vec4 uWarn; uniform float uGone, uNear;
${VEIL}#endif
void main(){
  if (vW.y < uClip || vMat.y > 250.) discard;
  #ifdef FOE
  if ((uNear > 0. && distance(cameraPosition, vW) < uNear) || veil(vW) < .6) discard;
  if (uGone > 0. && hash12(floor(vRest.xy * 46.) + floor(vRest.z * 46.) * 17.) * .72 + .28 * texture2D(uPaint, vRest.xy * .7 + vRest.z).r < uGone * 1.05) discard;
  if (uWarn.a > .02) { gl_FragColor = vec4(bubbled(fogged(mix(vec3(.05, .02, .03), uWarn.rgb, sat(uWarn.a * 1.6)), vW), vW), 1.); return; }
  #endif
  vec3 a = vCol.rgb * vCol.rgb; int id = int(vMat.x + .5); vec3 k = id == 14 || id == 24 ? vec3(.36, .17, .15) : vec3(.20, .16, .20);
  vec3 c = mix(a * k, vec3(.022, .015, .026), .30) * mix(uShade * 1.2, uSunCol, .4) * uDay; gl_FragColor = vec4(bubbled(fogged(c, vW), vW), 1.);
}
`;

const v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) }), c3 = () => ({ value: new THREE.Color() });
/** The controls of one face. */
export const faceUniforms = () => ({
  /** 1 / size, eye line, nose, mouth */ uF0: v4(9, 1.628, -0.52, -0.86), /** half width, height above and below, distance from the middle */ uEye: v4(0.25, 0.2, 0.16, 0.47), /** slant, lash, iris size */ uEye2: v4(0.06, 1, 1, 0),
  /** left, right, smile, where the lid is highest */ uLid: v4(1, 1, 0, 0), /** lift, slant, thickness, height */ uBrow: v4(0, 0, 0.026, 0.4), /** open, half width, smile, round */ uMouth: v4(0, 0.13, 0.4, 0), /** x, y, iris, sparkle */ uGaze: v4(0, 0, 1, 1), /** blush, freckles, years, paint */ uMark: v4(0.3, 0, 0, 0),
  uIrisA: c3(), uIrisB: c3(), uLash: c3(), uBrowC: c3(), uLip: c3(), uPaintC: c3(), uHeadR: { value: new THREE.Matrix3() }, /** Height of the hem of whatever hangs from the waist. */ uHem: { value: 0.4 }, /** What is woven into the main garment: colour, and kind + strength (0..0.98). */ uPrint: v4(0, 0, 0, 0), /** Wet through, 0 to 1. */ uSoak: { value: 0 },
});
export type FaceU = ReturnType<typeof faceUniforms>;
/** The controls of a face on a display. */
export const screenUniforms = () => ({ /** open left, right, smiling eyes, mouth open */ uS0: v4(1, 1, 0, 0), /** gaze x, y, brow lift, slant */ uS1: v4(), /** blush, mouth curve, half width, iris */ uS2: v4(0.3, 0.6, 0.2, 1), uIrisA: c3(), uIrisB: c3(), uHeadR: { value: new THREE.Matrix3() } });
export type ScreenU = ReturnType<typeof screenUniforms>;
/** What people and the things they wear are painted with. With `face`, vertices of the `face` material get features drawn on them. */
export function heroMaterial(face?: FaceU | ScreenU, o: { ghost?: { value: number }; side?: THREE.Side; foe?: FoeU } = {}): THREE.ShaderMaterial {
  const defines: Record<string, any> = { HERO: 1 }, uniforms: any = { ...U, ...(face ?? {}) }, disp = !!face && 'uS0' in face; if (face) defines[disp ? 'SCREEN' : 'FACED'] = 1; if (o.ghost) { defines.GHOST = 1; uniforms.uAlpha = o.ghost; } if (o.foe) { defines.FOE = 1; Object.assign(uniforms, o.foe); }
  const m = new THREE.ShaderMaterial({ defines, uniforms, vertexShader: COMMON + WIND + VERT, fragmentShader: COMMON + SHADOW + FOG + TABLES + CEL + (disp ? SCREEN : face ? FACE + FOLD : '') + FRAG, side: o.side ?? THREE.FrontSide, transparent: !!o.ghost });
  m.userData.depth = (base ??= toonMaterial()).userData.depth; return m;
}
let base: THREE.ShaderMaterial, ink: THREE.ShaderMaterial, plain: THREE.ShaderMaterial;
export const heroPlain = () => (plain ??= heroMaterial());
/** Thickness of the drawn line in pixels. */
export const inkWidth = { value: 1.15 };
export const inkMaterial = () => (ink ??= new THREE.ShaderMaterial({ defines: { INK: 1 }, uniforms: { ...U, uInkW: inkWidth }, vertexShader: COMMON + WIND + VERT, fragmentShader: COMMON + FOG + INK, side: THREE.BackSide }));
/** What an opponent's skin can do besides being painted: light up when struck, show a warning line when about to strike, and come apart. */
export const foeUniforms = () => ({ /** colour and amount */ uFlash: v4(1, 1, 1, 0), /** colour and amount of the warning line */ uWarn: v4(1.9, 0.42, 0.10, 0), /** 0 all there, 1 gone */ uGone: { value: 0 }, /** How brightly whatever glows on it glows. */ uCharge: { value: 1 }, /** Closer to the camera than this it lets the view through: for giants. */ uNear: { value: 0 }, /** Who must stay in sight, and how wide the gap is. */ uVeil: v4(0, 0, 0, 0) });
export type FoeU = ReturnType<typeof foeUniforms>;
/** Paint and outline for one opponent. */
export function foeSkin(u: FoeU, face?: ScreenU) { return { mat: heroMaterial(face, { foe: u }), ink: new THREE.ShaderMaterial({ defines: { INK: 1, HERO: 1, FOE: 1 }, uniforms: { ...U, uInkW: inkWidth, ...u }, vertexShader: COMMON + WIND + VERT, fragmentShader: COMMON + FOG + INK, side: THREE.BackSide }) }; }
export type Skin = ReturnType<typeof foeSkin> & { /** A body of the same make whose shape can be used again. */ like?: any };
/** Gives a mesh its outline. The line follows the mesh: same shape, same bones. */
export function outline(m: THREE.Mesh | THREE.SkinnedMesh, mat = inkMaterial()): THREE.Mesh {
  const s = m as THREE.SkinnedMesh; let q: THREE.Mesh; if (s.isSkinnedMesh) { const k = new THREE.SkinnedMesh(m.geometry, mat); k.bind(s.skeleton, s.bindMatrix); k.boundingSphere = s.boundingSphere; q = k; } else q = new THREE.Mesh(m.geometry, mat); q.frustumCulled = m.frustumCulled; q.userData.ink = true; return q;
}
/** Paint, outline and shadow for bodies that a vertex shader of their own moves: whatever swims. `move` declares `MOVED`, which leaves the place in `w4`. */
export function swimSkin(move: string, uniforms: Record<string, THREE.IUniform>, jelly = false) {
  const u = { ...U, ...uniforms }, m = new THREE.ShaderMaterial({ defines: jelly ? { SCALY: 1, JELLY: 1 } : { SCALY: 1 }, uniforms: u, vertexShader: COMMON + move, fragmentShader: COMMON + SHADOW + FOG + TABLES + CEL + SCALY + FRAG, transparent: jelly, side: jelly ? THREE.DoubleSide : THREE.FrontSide });
  m.userData.depth = new THREE.ShaderMaterial({ uniforms: u, vertexShader: COMMON + move, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }' });
  return { mat: m, ink: new THREE.ShaderMaterial({ defines: { INK: 1 }, uniforms: { ...u, uInkW: inkWidth }, vertexShader: COMMON + move, fragmentShader: COMMON + FOG + INK, side: THREE.BackSide }) };
}
