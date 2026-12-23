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
  return c * uDay;
}
`;
const FACE = /* glsl */ `
uniform vec4 uF0, uEye, uEye2, uLid, uBrow, uMouth, uGaze, uMark; uniform vec3 uIrisA, uIrisB, uLash, uBrowC, uLip, uPaintC; uniform mat3 uHeadR;
float cv(float d, float px){ return sat(.5 - d / px); }
float seg(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 q = p - a, d = b - a; float h = sat(dot(q, d) / dot(d, d)); return length(q - d * h) - mix(r0, r1, h); }
float arcU(float t){ t = clamp(t, -1., 1.); t -= .17 * (1. - t * t); return pow(max(1. - pow(abs(t), 2.35), 0.), .58); }
float arcD(float t){ t = clamp(t, -1., 1.); return pow(max(1. - pow(abs(t), 2.5), 0.), .8); }
float shutLine(float t){ return mix(-uEye.z * .6 * arcD(t), uEye.y * .62 * arcU(t) - .055, smoothstep(.35, .7, uLid.z)); }
/** Where the upper lid is at t (-1 at the nose, 1 at the temple): anger presses the inner end down, sorrow the outer. */
float lidU(float t, float open){ float q = clamp(t, -1., 1.), u = uEye.y * arcU(t); u -= max(uBrow.y, 0.) * .06 * (1. - q) + max(-uBrow.y, 0.) * .045 * (1. + q); return mix(shutLine(t), max(u, -uEye.z * .4 * arcD(t)), open); }
/** Everything on a face, in units of ten centimetres from the middle of the eye line. own: how far it keeps its own colour whatever the light. */
vec3 drawFace(vec3 alb, vec2 p, vec3 Vh, out float own){
  float px = max(fwidth(p.x), fwidth(p.y)) * 1.15 + .0004, s = p.x < 0. ? -1. : 1., ax = abs(p.x); own = 0.;
  vec3 crease = alb * vec3(.60, .36, .34);
  // ---- cheeks, freckles, paint, years
  vec2 ck = (vec2(ax, p.y) - vec2(.66, -.36)) / vec2(.25, .115); alb = mix(alb, alb * vec3(1.10, .62, .58) + vec3(.035, 0., 0.), uMark.x * exp(-dot(ck, ck) * 1.4) * .95);
  { float f = uEye2.w + .05 * sin(p.x * 11. + 1.) + .10 * p.x * p.x; alb *= mix(vec3(1.), vec3(.86, .66, .66), cv(f - p.y, px) * step(.01, uEye2.w)); } // the fringe throws a shadow
  if (uMark.y > 0.) { vec2 g = p * 15., i = floor(g), f = fract(g) - .5; float h = hash12(i + 7.), r = .10 + .14 * hash12(i + 31.); vec2 o = vec2(hash12(i + 3.), hash12(i + 11.)) * .5 - .25; float z = exp(-pow((ax - .42) / .30, 2.) - pow((p.y + .32) / .13, 2.)); alb = mix(alb, alb * vec3(.80, .56, .44), step(1. - .62 * z, h) * cv((length(f - o) - r) / 15., px) * uMark.y); }
  if (uMark.w > .5 && uMark.w < 1.5) { float d = min(seg(vec2(ax, p.y), vec2(.55, -.36), vec2(.92, -.27), .022, .016), seg(vec2(ax, p.y), vec2(.57, -.47), vec2(.86, -.40), .020, .012)); alb = mix(alb, uPaintC, cv(d, px) * .88); }
  else if (uMark.w > 1.5 && uMark.w < 2.5) { float d = min(seg(p, vec2(-.13, -.33), vec2(.13, -.33), .022, .022), length(p - vec2(0., .74)) - .045); alb = mix(alb, uPaintC, cv(d, px) * .85); }
  else if (uMark.w > 2.5) { float d = min(seg(p, vec2(.62, -.42), vec2(.86, -.33), .035, .012), seg(p, vec2(.66, -.50), vec2(.80, -.46), .018, .008)); alb = mix(alb, uPaintC, cv(d, px) * .55); }
  float hw = uEye.x; vec2 e = vec2(ax - uEye.w, p.y); e.y -= uEye2.x * e.x; float t = e.x / hw, open = s > 0. ? uLid.x : uLid.y, u1 = lidU(t, open), lo = -uEye.z * arcD(t) * (1. - .6 * uLid.z), l1 = mix(shutLine(t), lo, smoothstep(0., .22, open)); u1 = max(u1, l1);
  if (uMark.z > 0.) { vec2 q = vec2(ax, p.y); float o = uEye.w + hw, d = min(seg(q, vec2(.19, -.52), vec2(.27, -.76), .005, .002), min(seg(q, vec2(o + .07, -.02), vec2(o + .15, .02), .005, .001), seg(q, vec2(o + .06, -.08), vec2(o + .15, -.09), .005, .001))); d = min(d, max(abs(e.y + uEye.z + .065 - .05 * t * t) - .0035, (abs(t) - .62) * hw)); alb = mix(alb, crease, cv(d, px) * .62 * uMark.z); }
  // ---- nose and mouth
  float dn = (length((p - vec2(.016, uF0.z)) / vec2(.036, .015)) - 1.) * .015; alb = mix(alb, crease, cv(dn, px * 1.4) * .62); alb = mix(alb, vec3(1., .96, .92), cv((length((p - vec2(-.012, uF0.z + .062)) / vec2(.013, .02)) - 1.) * .014, px * 1.5) * .42);
  float mx = p.x / uMouth.y, m2 = min(mx * mx, 1.), y0 = uF0.w, my = y0 + uMouth.z * .062 * (m2 - .42), mo = uMouth.x, side = (abs(mx) - 1.) * uMouth.y;
  alb = mix(alb, crease, cv((length((p - vec2(0., y0 - mo * .17 - .085)) / vec2(.06, .010)) - 1.) * .010, px * 1.6) * .38);
  if (mo > .03) {
    float top = my + .022 * mo * (1. - m2), bot = my - mo * .185 * pow(max(1. - m2, 0.), mix(.85, .5, uMouth.w)), d = max(max(p.y - top, bot - p.y), side), b0 = y0 - uMouth.z * .026 - mo * .185;
    vec3 in_ = mix(vec3(.17, .022, .035), vec3(.78, .20, .19), cv((length((p - vec2(0., b0 + .004)) / vec2(uMouth.y * .66, .03 + .055 * mo)) - 1.) * .05, px)); in_ = mix(in_, vec3(.94, .92, .90), cv(max(top - .032 * smoothstep(.12, .45, mo) - p.y, (abs(mx) - .86) * uMouth.y), px) * smoothstep(.1, .3, mo));
    float k = cv(d, px); alb = mix(alb, uLip, cv(d - .010, px)); alb = mix(alb, in_, k); own = max(own, k * .45);
  } else { float d = max(abs(p.y - my) - (.0095 * (1. - .7 * m2) + .0015), side); alb = mix(alb, uLip, cv(d, px)); d = min(length(vec2(ax - uMouth.y, p.y - y0 - uMouth.z * .062 * .58)) - .010, 1.); alb = mix(alb, uLip, cv(d, px) * .8); }
  // ---- eyes
  float wh = cv(max(max(e.y - u1, l1 - e.y), (abs(t) - 1.) * hw), px) * smoothstep(.02, .08, open);
  if (wh > 0.) {
    vec2 pr = Vh.xy / max(Vh.z, .3) * .042, c = vec2(-.012 + s * (uGaze.x * .085 + pr.x), (uEye.y - uEye.z) * .5 + .018 + uGaze.y * .055 + pr.y), ei = vec2(e.x, p.y) - c, ri = vec2(uEye.x * .60, (uEye.y + uEye.z) * .52) * uEye2.z * uGaze.z, d = ei / ri; float r = length(d), ny = d.y;
    vec3 ir = mix(uIrisA, uIrisB, smoothstep(-.35, .60, ny)); ir += uIrisA * .9 * smoothstep(.18, .70, -ny) * smoothstep(.90, .74, r); ir = mix(ir, uIrisB * .30, smoothstep(.76, .88, r)); // a dark rim, a glow at the foot
    ir = mix(ir, uIrisB * .10, cv((length(d / vec2(.40, .46) - vec2(0., .10)) - 1.) * ri.x * .42, px));
    vec3 ec = mix(vec3(.90, .90, .94), ir, cv((r - 1.) * ri.x, px)); ec *= mix(vec3(1.), vec3(.62, .58, .74), cv(u1 - e.y - .058 * open, px));
    float hl = cv((length((ei - ri * vec2(-.36 * s, .40)) / (ri * vec2(.33, .32) * uGaze.w)) - 1.) * .05, px); hl = max(hl, .85 * cv((length((ei - ri * vec2(.38 * s, -.46)) / (ri * vec2(.16, .15) * uGaze.w)) - 1.) * .025, px)); ec = mix(ec, vec3(1.08), hl);
    alb = mix(alb, ec, wh); own = mix(own, .70 + .3 * hl, wh);
  }
  // ---- lids, lashes, brows
  float past = max(t - 1., 0.), th = hw * mix(.045, .20, smoothstep(-1.1, 0., t)) * mix(1., .72, smoothstep(.4, 1., t)) * uEye2.y * mix(.62, 1., open) * (1. - sat(past / .30)), ly = u1 + past * hw * mix(-.35, .42, open);
  float dc = max(abs(e.y - u1 - .050 - .020 * open) - .0042, max(-.72 - t, t - .92) * hw); alb = mix(alb, crease, cv(dc, px) * .75 * smoothstep(.2, .6, open));
  float dw = max(abs(e.y - l1 + .003) - .0058, (abs(t) - 1.02) * hw); alb = mix(alb, mix(crease, uLash, .55), cv(dw, px) * smoothstep(-.35, .55, t) * smoothstep(.1, .3, open));
  float dl = max(max(ly - .011 - e.y, e.y - ly - th), max(-1.03 - t, t - 1.30) * hw);
  if (uEye2.y > .95) { float k = mix(-.4, 1., open); vec2 a = vec2(hw * .84, lidU(.84, open) + .016), b = vec2(hw * .60, lidU(.60, open) + .034); dl = min(dl, min(seg(e, a, a + vec2(.088, .050 * k), .017, .001), seg(e, b, b + vec2(.060, .060 * k), .014, .001))); }
  alb = mix(alb, uLash, cv(dl, px)); own = mix(own, .25, cv(dl, px));
  float bx = (ax - uEye.w + .02) / (hw * 1.14), bq = clamp(bx, -1., 1.), by = uBrow.w + uBrow.x * .08 + uBrow.y * .10 * bx + .042 * (1. - bq * bq), bt = uBrow.z * mix(1., .16, smoothstep(-.3, 1., bx)) * mix(.6, 1., smoothstep(-1., -.75, bx));
  alb = mix(alb, uBrowC, cv(max(abs(p.y - by) - bt, (abs(bx) - 1.) * hw), px));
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
const FRAG = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec4 vCol; varying vec3 vRest; flat varying vec4 vMat;
#ifdef GHOST
uniform float uAlpha;
#endif
#ifdef FOE
uniform vec4 uFlash; uniform float uGone;
#endif
void main(){
  if (vW.y < uClip) discard;
  #ifdef FOE
  float gone = 0.; if (uGone > 0.) { gone = hash12(floor(vRest.xy * 46.) + floor(vRest.z * 46.) * 17.) * .72 + .28 * texture2D(uPaint, vRest.xy * .7 + vRest.z).r; if (gone < uGone * 1.05) discard; }
  #endif
  vec3 V = normalize(cameraPosition - vW), N = normalize(vN), alb = vCol.rgb * vCol.rgb; if (!gl_FrontFacing) N = -N;
  int id = int(vMat.x + .5); vec4 A = MA[id], B = MB[id]; bool face = id == 24; int kind = id == 14 || face ? 1 : id == 25 ? 2 : 0;
  vec4 pt = texture2D(uPaint, vUv * A.xy); float br = mix(pt.r, pt.b, B.y), own = 0., lit, al = 1.;
  alb *= 1. + (br - .5) * A.z * (kind == 0 ? .62 : .5);
  #ifdef FACED
  if (face) { vec2 p = vec2(vRest.x, vRest.y - uF0.y) * uF0.x; if (vRest.z > .02) alb = drawFace(alb, p, uHeadR * V, own); }
  #endif
  #ifdef SCREEN
  vec4 lamp = vec4(0.); if (face) { alb = mix(vec3(.030, .075, .105), vec3(.055, .15, .19), sat(vRest.y * 4. + .5)); kind = 0; lamp = drawScreen((vRest.xy - uS1.xy * 0.) * 10., uHeadR * V); }
  #endif
  // the sun's own shadow map is coarse beside a nose: ask it a little way out from the face
  float sh = sunShadow(vW + (face ? uSunDir * .15 + N * .03 : N * .012), N, .5);
  vec3 c = cel(alb, N, V, vW, vCol.a, br, sh, kind, lit);
  if (kind == 2) { // the bright band that runs round a head of hair, broken by its locks
    float q = dot(N, normalize(V + vec3(0., 1.15, 0.) + uSunDir * .3)), z = abs(fract(vUv.x * 2.4) - .5) * .055, ring = smoothstep(.908, .922, q + z) * (1. - smoothstep(.966, .976, q - z * .6));
    c += ring * mix(alb * 1.5, vec3(1., .95, .88), .30) * uDay * mix(uShade * .42, uSunCol * .52, lit);
  }
  float rim = smoothstep(.64, .72, 1. - sat(dot(N, V))) * smoothstep(-.5, .35, dot(N, uSunDir) + .5 * dot(-V, uSunDir));
  c += rim * mix(uSky, uGlow, sat(dot(-V, uSunDir) * .5 + .5)) * (.35 + alb) * (.20 + .45 * sh) * .55 * uDay * vCol.a * (1. - own);
  if (A.w > .75) { // brass and glass: polished bands
    vec3 R = reflect(-V, N); float h = R.y * .5 + .5 + (br - .5) * .06; vec3 dk = alb * mix(uShade, vec3(.62, .42, .30), id == 10 ? 1. : 0.) * .62, lt = mix(alb, vec3(1., .97, .86), .62) * 1.25 * mix(uShade, uSunCol, .3 + .7 * sh);
    vec3 m = mix(dk, alb * mix(uShade, uSunCol, .35 + .65 * sh) * 1.05, smoothstep(.42, .45, h)); m = mix(m, lt, smoothstep(.62, .635, h) * (1. - smoothstep(.755, .77, h)) * .9 + smoothstep(.88, .895, h) * .45); c = mix(c, m * uDay, id == 10 ? .9 : .55);
  }
  float sp = pow(max(dot(N, normalize(V + uSunDir)), 0.), mix(12., 90., A.w)); c += smoothstep(.50, .56, sp) * A.w * (id == 3 ? .30 : 1.) * uSunCol * sh * .55 * uDay * step(.02, A.w);
  c = mix(c, alb * uDay * mix(uShade * 1.22, uSunCol * 1.10, .30 + .62 * lit), own);
  float emit = vMat.z / 255.; c = mix(c, alb * (1. + emit * 2.2) * (.9 + .2 * br), sat(emit * 1.4));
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
varying vec3 vRest; uniform vec4 uWarn; uniform float uGone;
#endif
void main(){
  if (vW.y < uClip || vMat.y > 250.) discard;
  #ifdef FOE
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
  /** left, right, smile */ uLid: v4(1, 1, 0, 0), /** lift, slant, thickness, height */ uBrow: v4(0, 0, 0.026, 0.4), /** open, half width, smile, round */ uMouth: v4(0, 0.13, 0.4, 0), /** x, y, iris, sparkle */ uGaze: v4(0, 0, 1, 1), /** blush, freckles, years, paint */ uMark: v4(0.3, 0, 0, 0),
  uIrisA: c3(), uIrisB: c3(), uLash: c3(), uBrowC: c3(), uLip: c3(), uPaintC: c3(), uHeadR: { value: new THREE.Matrix3() },
});
export type FaceU = ReturnType<typeof faceUniforms>;
/** The controls of a face on a display. */
export const screenUniforms = () => ({ /** open left, right, smiling eyes, mouth open */ uS0: v4(1, 1, 0, 0), /** gaze x, y, brow lift, slant */ uS1: v4(), /** blush, mouth curve, half width, iris */ uS2: v4(0.3, 0.6, 0.2, 1), uIrisA: c3(), uIrisB: c3(), uHeadR: { value: new THREE.Matrix3() } });
export type ScreenU = ReturnType<typeof screenUniforms>;
/** What people and the things they wear are painted with. With `face`, vertices of the `face` material get features drawn on them. */
export function heroMaterial(face?: FaceU | ScreenU, o: { ghost?: { value: number }; side?: THREE.Side; foe?: FoeU } = {}): THREE.ShaderMaterial {
  const defines: Record<string, any> = { HERO: 1 }, uniforms: any = { ...U, ...(face ?? {}) }, disp = !!face && 'uS0' in face; if (face) defines[disp ? 'SCREEN' : 'FACED'] = 1; if (o.ghost) { defines.GHOST = 1; uniforms.uAlpha = o.ghost; } if (o.foe) { defines.FOE = 1; Object.assign(uniforms, o.foe); }
  const m = new THREE.ShaderMaterial({ defines, uniforms, vertexShader: COMMON + WIND + VERT, fragmentShader: COMMON + SHADOW + FOG + TABLES + CEL + (disp ? SCREEN : face ? FACE : '') + FRAG, side: o.side ?? THREE.FrontSide, transparent: !!o.ghost });
  m.userData.depth = (base ??= toonMaterial()).userData.depth; return m;
}
let base: THREE.ShaderMaterial, ink: THREE.ShaderMaterial, plain: THREE.ShaderMaterial;
export const heroPlain = () => (plain ??= heroMaterial());
/** Thickness of the drawn line in pixels. */
export const inkWidth = { value: 1.15 };
export const inkMaterial = () => (ink ??= new THREE.ShaderMaterial({ defines: { INK: 1 }, uniforms: { ...U, uInkW: inkWidth }, vertexShader: COMMON + WIND + VERT, fragmentShader: COMMON + FOG + INK, side: THREE.BackSide }));
/** What an opponent's skin can do besides being painted: light up when struck, show a warning line when about to strike, and come apart. */
export const foeUniforms = () => ({ /** colour and amount */ uFlash: v4(1, 1, 1, 0), /** colour and amount of the warning line */ uWarn: v4(1.9, 0.42, 0.10, 0), /** 0 all there, 1 gone */ uGone: { value: 0 } });
export type FoeU = ReturnType<typeof foeUniforms>;
/** Paint and outline for one opponent. */
export function foeSkin(u: FoeU, face?: ScreenU) { return { mat: heroMaterial(face, { foe: u }), ink: new THREE.ShaderMaterial({ defines: { INK: 1, HERO: 1, FOE: 1 }, uniforms: { ...U, uInkW: inkWidth, ...u }, vertexShader: COMMON + WIND + VERT, fragmentShader: COMMON + FOG + INK, side: THREE.BackSide }) }; }
export type Skin = ReturnType<typeof foeSkin> & { /** A body of the same make whose shape can be used again. */ like?: any };
/** Gives a mesh its outline. The line follows the mesh: same shape, same bones. */
export function outline(m: THREE.Mesh | THREE.SkinnedMesh, mat = inkMaterial()): THREE.Mesh {
  const s = m as THREE.SkinnedMesh; let q: THREE.Mesh; if (s.isSkinnedMesh) { const k = new THREE.SkinnedMesh(m.geometry, mat); k.bind(s.skeleton, s.bindMatrix); k.boundingSphere = s.boundingSphere; q = k; } else q = new THREE.Mesh(m.geometry, mat); q.frustumCulled = m.frustumCulled; q.userData.ink = true; return q;
}
