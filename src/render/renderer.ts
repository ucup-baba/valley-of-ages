import * as THREE from 'three';
import { U } from './uniforms';
import { COMMON } from './glsl';
import { clamp } from '../core/math';
import { settings } from '../core/settings';
import type { Water } from './water';

/** Layers: what each camera is allowed to see. */
export const LAYER = { main: 0, reflect: 1, castStatic: 2, castDynamic: 3, late: 4 } as const;

export interface Quality { name: 'high' | 'low'; scale: number; msaa: number; shadow: number; ao: boolean; rays: boolean; bloom: boolean; fancyWater: boolean; grass: number }
export const QUALITY: Record<'high' | 'low', Quality> = {
  high: { name: 'high', scale: 1, msaa: 4, shadow: 2048, ao: true, rays: true, bloom: true, fancyWater: true, grass: 1 },
  low: { name: 'low', scale: 0.8, msaa: 0, shadow: 1024, ao: false, rays: false, bloom: true, fancyWater: false, grass: 0.45 },
};

const FS = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (frag: string, uniforms: any, defines: any = {}) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms, defines, depthTest: false, depthWrite: false });
const t = (v: any = null) => ({ value: v });

export class Renderer {
  gl: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(52, 1, 0.12, 900);
  q: Quality = { ...QUALITY.high };
  water: Water;
  staticDirty = true;
  w = 2; h = 2;
  /** 0..1 fade to a flat colour, and small screen effects driven by the game. */
  fx = { fade: t(0), fadeCol: t(new THREE.Color('#0a2a45')), flash: t(0), blue: t(0), speed: t(0), cold: t(0), under: t(0), /** A moment drawn in ink: how much, white on black instead, which drawing it is, and whether the colour comes back into it. */ manga: t(new THREE.Vector4()), mangaP: t(new THREE.Vector2(0.5, 0.5)), mangaC: t(new THREE.Color('#ff5a2a')) };
  casters: THREE.Mesh[] = [];
  private main: THREE.WebGLRenderTarget; private copy: THREE.WebGLRenderTarget; private refl: THREE.WebGLRenderTarget;
  private lin: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private ao2: THREE.WebGLRenderTarget; private rays: THREE.WebGLRenderTarget; private bloom: THREE.WebGLRenderTarget[] = [];
  private shS: THREE.WebGLRenderTarget; private shD: THREE.WebGLRenderTarget;
  private sunCam = new THREE.OrthographicCamera(); private dynCam = new THREE.OrthographicCamera(); private reflCam = new THREE.PerspectiveCamera();
  private quad: THREE.Mesh; private quadScene = new THREE.Scene(); private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private m: Record<string, THREE.ShaderMaterial> = {};
  private black: THREE.DataTexture; private white: THREE.DataTexture;

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; // the composite pass does its own conversion
    this.gl.toneMapping = THREE.NoToneMapping;
    this.gl.autoClear = false; this.gl.shadowMap.enabled = false; this.gl.info.autoReset = false;
    this.scene.matrixWorldAutoUpdate = false;
    const px = (v: number) => { const d = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); d.needsUpdate = true; return d; };
    this.black = px(0); this.white = px(255);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.quadScene.add(this.quad);
    this.shD = this.depthTarget(1024); this.shS = this.depthTarget(this.q.shadow);
    U.uShS.value = this.shS.depthTexture; U.uShD.value = this.shD.depthTexture;
    this.materials();
  }
  private depthTarget(size: number) {
    const d = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    return new THREE.WebGLRenderTarget(size, size, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  }
  private materials() {
    const view = { uProj: t(new THREE.Vector4()), uNF: t(new THREE.Vector2(0.12, 900)) };
    const DEPTHFN = 'uniform highp sampler2D uDepth; uniform vec4 uProj; uniform vec2 uNF; float lin(float d){ float z = d * 2. - 1.; return 2. * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x)); }\n';
    this.m.copy = pass('uniform sampler2D uTex; void main(){ gl_FragColor = texture2D(uTex, vUv); }', { uTex: t() });
    this.m.lin = pass(`precision highp float; ${DEPTHFN} void main(){ gl_FragColor = vec4(lin(texture2D(uDepth, vUv).x)); }`, { uDepth: t(), ...view });
    this.m.ao = pass(`precision highp float; ${DEPTHFN}
      vec3 vp(vec2 uv){ float z = texture2D(uDepth, uv).x; return vec3((uv * 2. - 1.) * uProj.xy * z, -z); }
      void main(){
        if (texture2D(uDepth, vUv).x > 70.) { gl_FragColor = vec4(1.); return; }
        vec3 p = vp(vUv), n = normalize(cross(dFdx(p), dFdy(p)));
        float R = .85, a = 0., rot = 6.283 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        float pr = min(R / (-p.z) / uProj.y * .5, .12);
        for (int i = 0; i < 7; i++) {
          float k = (float(i) + .5) / 7., an = rot + k * 15.08; vec2 o = vec2(cos(an) * uProj.y / uProj.x, sin(an)) * pr * k;
          vec3 v = vp(vUv + o) - p; float vv = dot(v, v), vn = dot(v, n) - .012 * -p.z * .25 - .01;
          a += max(R * R - vv, 0.) * max(R * R - vv, 0.) * max(vn, 0.) / (vv + .02);
        }
        a = max(0., 1. - a * 1.9 / (R * R * R * R) / 7. * 1.15);
        gl_FragColor = vec4(mix(a, 1., smoothstep(35., 70., -p.z)), 0., 0., 1.);
      }`, { uDepth: t(), ...view });
    this.m.aoBlur = pass(`precision highp float; ${DEPTHFN} uniform sampler2D uTex; uniform vec2 uPx;
      void main(){ float z = texture2D(uDepth, vUv).x, s = 0., w = 0.;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 q = vUv + vec2(float(i), float(j)) * 1.4 * uPx; float k = exp(-abs(texture2D(uDepth, q).x - z) / (z * .02 + .02)); s += texture2D(uTex, q).r * k; w += k; }
        gl_FragColor = vec4(vec3(s / max(w, .001)), 1.); }`, { uTex: t(), uPx: t(new THREE.Vector2()), uDepth: t(), ...view });
    this.m.rays = pass(`precision highp float; uniform sampler2D uTex; uniform highp sampler2D uDepth; uniform vec3 uSun; uniform float uAspect;
      void main(){ vec2 dv = (uSun.xy - vUv); float l = length(dv * vec2(uAspect, 1.)); dv *= min(1., .75 / max(l, .001)) / 22.;
        vec2 q = vUv + dv * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00583)))); vec3 a = vec3(0.); float k = 1.;
        for (int i = 0; i < 22; i++) { q += dv; float sky = step(800., texture2D(uDepth, q).x) * step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.); a += min(texture2D(uTex, q).rgb, vec3(1.6)) * sky * k * smoothstep(.62, .0, length((uSun.xy - q) * vec2(uAspect, 1.))); k *= .955; }
        gl_FragColor = vec4(a / 22. * uSun.z, 1.); }`, { uTex: t(), uDepth: t(), uSun: t(new THREE.Vector3()), uAspect: t(1) });
    this.m.down = pass(`uniform sampler2D uTex; uniform vec2 uPx; uniform float uThr;
      vec3 s(vec2 o){ vec3 c = min(texture2D(uTex, vUv + o * uPx).rgb, vec3(6.)); if (uThr > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uThr, uThr + .5, l); } return c; }
      void main(){ gl_FragColor = vec4((s(vec2(0.)) * 4. + s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.)) + (s(vec2(0., 1.6)) + s(vec2(0., -1.6)) + s(vec2(1.6, 0.)) + s(vec2(-1.6, 0.))) * 1.5) / 14., 1.); }`, { uTex: t(), uPx: t(new THREE.Vector2()), uThr: t(0) });
    this.m.up = pass(`uniform sampler2D uTex, uAdd; uniform vec2 uPx; uniform float uK;
      void main(){ vec3 c = vec3(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture2D(uTex, vUv + vec2(float(i), float(j)) * uPx).rgb * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16. * uK + texture2D(uAdd, vUv).rgb, 1.); }`, { uTex: t(), uAdd: t(), uPx: t(new THREE.Vector2()), uK: t(1) });
    this.m.final = pass(COMMON + DEPTHFN + `
      uniform sampler2D uScene, uAo, uBloom, uRays; uniform vec2 uPx, uCanvas; uniform vec3 uFadeCol, uMangaC; uniform vec4 uManga; uniform vec2 uMangaP; uniform float uFade, uFlash, uBlue, uSpeed, uCold, uUnder, uFxaa, uInk;
      vec3 tc(vec2 uv){ return texture2D(uScene, uv).rgb; }
      float lu(vec3 c){ c = c / (1. + c); return dot(c, vec3(.3, .59, .11)); }
      vec3 fxaa(vec2 uv){
        vec3 m = tc(uv), nw = tc(uv + vec2(-.5, -.5) * uPx), ne = tc(uv + vec2(.5, -.5) * uPx), sw = tc(uv + vec2(-.5, .5) * uPx), se = tc(uv + vec2(.5, .5) * uPx);
        float a = lu(nw), b = lu(ne), c = lu(sw), d = lu(se), e = lu(m), lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d)));
        if (hi - lo < max(.02, hi * .09)) return m;
        vec2 dir = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((a + b + c + d) * .03, .008)), -7., 7.) * uPx;
        vec3 A = .5 * (tc(uv - dir / 6.) + tc(uv + dir / 6.)), B = A * .5 + .25 * (tc(uv - dir * .5) + tc(uv + dir * .5)); float lb = lu(B);
        return lb < lo || lb > hi ? A : B;
      }
      void main(){
        vec2 uv = vUv, cc = uv - .5; float r = length(cc * vec2(.8, 1.));
        if (uUnder > .0) uv += vec2(sin(uv.y * 22. + uTime * 1.9), cos(uv.x * 19. + uTime * 1.6)) * .0032 * uUnder;
        vec3 c = uFxaa > .5 ? fxaa(uv) : tc(uv);
        if (uSpeed > .01) { vec3 b = c; for (int i = 1; i < 6; i++) b += tc(uv - cc * float(i) * .012 * uSpeed * smoothstep(.12, .6, r)); c = b / 6.; }
        float dz = texture2D(uDepth, uv).x, z = lin(dz);
        // a little pigment gathers where one shape ends and another begins
        vec2 o = uPx * 1.25; float zx = lin(texture2D(uDepth, uv + vec2(o.x, 0.)).x) + lin(texture2D(uDepth, uv - vec2(o.x, 0.)).x) - 2. * z, zy = lin(texture2D(uDepth, uv + vec2(0., o.y)).x) + lin(texture2D(uDepth, uv - vec2(0., o.y)).x) - 2. * z;
        float ink = smoothstep(.05, .3, (abs(zx) + abs(zy)) / (z + .6)) * step(dz, .99999) * exp(-z * .012) * smoothstep(-.02, .06, zx + zy);
        vec4 pg = texture2D(uPaint, uv * uCanvas / 420.), ph = texture2D(uPaint, uv * uCanvas / 190.);
        c *= mix(vec3(1.), uShade * vec3(.62, .60, .70), ink * uInk * (.35 + .65 * pg.r));
        c *= mix(uShade * .72 + .06, vec3(1.), texture2D(uAo, uv).r);
        c += texture2D(uRays, uv).rgb * .55; c += texture2D(uBloom, uv).rgb * .30;
        // paper: the wash pools and thins with the grain
        float l0 = dot(c, vec3(.3, .59, .11));
        c *= 1. + (pg.b - .5) * .075 + (ph.a - .5) * .085; c = mix(vec3(l0), c, 1.02);
        c = max(c, 0.); c = c / (1. + max(c - .8, 0.) * .55); // only the brightest values are compressed
        c *= 1. - .30 * smoothstep(.38, .85, r); c = mix(c, vec3(.80, .89, 1.) * (.75 + .35 * ph.a), uCold * smoothstep(.34, .8, r + (pg.r - .5) * .3));
        c = mix(c, mix(vec3(.003, .022, .062), vec3(.66, .83, .93), pow(sat(l0 * 1.12), 1.55)), uBlue);
        if (uManga.x > .001) { // brush strokes flying out from one point, and nothing in between black and white
          vec2 d = (uv - uMangaP) * vec2(uCanvas.x / uCanvas.y, 1.); float rd = length(d), s = (atan(d.y, d.x) / 6.28319 + .5) * 84., id = floor(s), f = abs(fract(s) - .5) * 2., q = hash12(vec2(id, uManga.z + 3.)), v = l0 + (pg.r - .5) * .16 + (ph.a - .5) * .10;
          float ray = step(f, (.25 + q) * smoothstep(.10 + .42 * q, .95, rd)) * step(.22, q), dark = 1. - step(.17, v), mid = step(.17, v) * (1. - step(.33, v)), edge = smoothstep(.55, 1.05, rd + (pg.r - .5) * .3);
          vec3 m = mix(vec3(1.), vec3(0.), dark); m = mix(m, uMangaC, mid * .95); m = mix(m, vec3(0.), max(ray, 0.) * (1. - uManga.w * .4)); if (uManga.y > .5) { m = vec3(1. - max(dark, mid)); m = mix(1. - m, vec3(1.), ray); m *= 1. - .6 * edge; }
          c = mix(c, m, uManga.x);
        }
        c = mix(c, vec3(.86, .97, 1.) * 1.2, uFlash); c = mix(c, uFadeCol * (.9 + .2 * ph.a), uFade);
        c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
        gl_FragColor = vec4(c + (hash12(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 255., 1.);
      }`, { ...U, uScene: t(), uAo: t(), uBloom: t(), uRays: t(), uDepth: t(), uPx: t(new THREE.Vector2()), uCanvas: t(new THREE.Vector2()), uFxaa: t(0), uInk: t(0.75), ...view,
      uFade: this.fx.fade, uFadeCol: this.fx.fadeCol, uFlash: this.fx.flash, uBlue: this.fx.blue, uSpeed: this.fx.speed, uCold: this.fx.cold, uUnder: this.fx.under, uManga: this.fx.manga, uMangaP: this.fx.mangaP, uMangaC: this.fx.mangaC });
  }
  /** (Re)creates the targets for a canvas of cssW x cssH at the current quality. */
  resize(cssW: number, cssH: number, dpr: number) {
    const cw = Math.max(2, Math.round(cssW * dpr)), ch = Math.max(2, Math.round(cssH * dpr)), W = Math.max(2, Math.round(cw * this.q.scale)), H = Math.max(2, Math.round(ch * this.q.scale));
    this.gl.setPixelRatio(1); this.gl.setSize(cw, ch, false);
    this.camera.aspect = cssW / cssH;
    if (this.main && this.main.width === W && this.main.height === H && this.main.samples === this.q.msaa && this.shS.width === this.q.shadow) return;
    this.w = W; this.h = H;
    for (const r of [this.main, this.copy, this.refl, this.lin, this.ao, this.ao2, this.rays, ...this.bloom]) { r?.depthTexture?.dispose(); r?.dispose(); }
    const hdr = { type: THREE.UnsignedInt101111Type as any, format: THREE.RGBFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false } as const;
    const depth = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.main = new THREE.WebGLRenderTarget(W, H, { ...hdr, depthTexture: depth, samples: this.q.msaa });
    const rt = (d: number, o: any = {}) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(W / d)), Math.max(2, Math.round(H / d)), { ...hdr, depthBuffer: false, ...o });
    this.copy = rt(2); this.refl = rt(2.6, { depthBuffer: true }); this.lin = rt(2, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.ao = rt(2, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat }); this.ao2 = rt(2, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat }); this.rays = rt(4);
    this.bloom = [rt(4), rt(8), rt(16), rt(32), rt(16), rt(8), rt(4)];
    if (this.shS.width !== this.q.shadow) { this.shS.depthTexture.dispose(); this.shS.dispose(); this.shS = this.depthTarget(this.q.shadow); U.uShS.value = this.shS.depthTexture; this.staticDirty = true; }
    this.water?.fancy(this.q.fancyWater);
  }
  private sent = new Set<string>();
  /**
   * Sends the shaders of everything under `o` that is new, and of their twins for the shadows, off to be compiled.
   * The driver does that on its own time while the rest of the valley is being put together; asked for only at the first picture, it would all have to be waited for.
   */
  prime(o: THREE.Object3D, /** Also what is marked `later`: nothing the first picture needs. */ all = false, /** No more than this many now, for when somebody is playing; says whether there are any left. */ most = Infinity): boolean {
    let more = false; const list: any[] = [], add = (c: any, m: THREE.Material) => { const k = m.uuid + m.version + (c.isSkinnedMesh ? 's' : '') + (c.isInstancedMesh ? 'i' : ''); if (this.sent.has(k)) return; if (list.length >= most) { more = true; return; } this.sent.add(k); list.push(Object.create(c, { material: { value: m } })); };
    o.traverse((c: any) => { if ((!c.isMesh && !c.isPoints && !c.isLine) || (c.userData.later && !all)) return; add(c, c.material); if (c.material.userData.depth) add(c, c.material.userData.depth); });
    for (const m of Object.values(this.m)) add(this.quad, m);
    if (list.length) this.gl.compile({ traverse: (f: any) => list.forEach(f), traverseVisible: () => { /* no lamps of three's own in here */ } } as any, this.camera, this.scene);
    return more;
  }
  /** Whether everything sent so far has come back. */
  get primed() { return this.gl.info.programs.every((p: any) => p.isReady()); }
  private blit(mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = mat; this.gl.setRenderTarget(to); this.gl.render(this.quadScene, this.quadCam); }

  private shadow(cam: THREE.OrthographicCamera, rt: THREE.WebGLRenderTarget, layer: number, half: number, c: THREE.Vector3, out: THREE.Matrix4) {
    const L = U.uSunDir.value, texel = (half * 2) / rt.width;
    cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half; cam.near = 1; cam.far = 520;
    cam.up.set(0, 1, 0); cam.position.copy(c).addScaledVector(L, 260); cam.lookAt(c); cam.updateMatrixWorld();
    // snap to whole texels so that shadows do not crawl as the player walks
    const v = c.clone().applyMatrix4(cam.matrixWorldInverse), sx = v.x - Math.round(v.x / texel) * texel, sy = v.y - Math.round(v.y / texel) * texel;
    const o = new THREE.Vector3(0, 0, 0).applyMatrix4(cam.matrixWorldInverse);
    cam.position.add(new THREE.Vector3(((o.x % texel) + texel) % texel + sx, ((o.y % texel) + texel) % texel + sy, 0).applyQuaternion(cam.quaternion));
    cam.updateMatrixWorld(); cam.updateProjectionMatrix(); cam.layers.set(layer);
    const swap = this.casters, keep: THREE.Material[] = [];
    for (let i = 0; i < swap.length; i++) { const m = swap[i].material as THREE.Material; keep[i] = m; swap[i].material = m.userData.depth ?? m; }
    this.gl.setRenderTarget(rt); this.gl.clear(true, true, false); this.gl.render(this.scene, cam);
    for (let i = 0; i < swap.length; i++) swap[i].material = keep[i];
    out.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  /** Called with every instance of every tree switched on, once per age. */
  onStatic: (begin: boolean) => void = () => {};

  /** What the light does, without the picture: enough to go before a snapshot. */
  shade(focus: THREE.Vector3) {
    const { gl, scene, camera } = this;
    gl.info.reset();
    scene.updateMatrixWorld();
    camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    if (this.staticDirty && U.uShK.value.x > 0) {
      this.onStatic(true); this.shadow(this.sunCam, this.shS, LAYER.castStatic, 128, new THREE.Vector3(0, 6, 0), U.uShSM.value); this.onStatic(false);
      this.staticDirty = false;
    }
    if (U.uShK.value.y > 0) this.shadow(this.dynCam, this.shD, LAYER.castDynamic, 20, focus, U.uShDM.value);
  }
  frame(focus: THREE.Vector3) {
    this.shade(focus); const { gl, scene, camera, q, m } = this, sunk = camera.position.y < U.uWater.value - 0.02 && U.uIce.value < 0.5; U.uSea.value.w = this.sea(camera.position.y, q.fancyWater); this.fx.under.value = sunk ? (settings.reduceMotion ? 0.2 : 1) : 0;
    const inWater = this.water?.mesh.visible, late = 1 << LAYER.late;
    if (q.fancyWater && inWater) {
      // mirror the camera in the water, and draw a reduced valley
      const rc = this.reflCam, h = U.uWater.value, tgt = camera.getWorldDirection(new THREE.Vector3());
      rc.fov = camera.fov; rc.aspect = camera.aspect; rc.near = camera.near; rc.far = camera.far; rc.layers.set(LAYER.reflect);
      const p = camera.position; rc.position.set(p.x, 2 * h - p.y, p.z); rc.up.set(0, 1, 0);
      rc.lookAt(p.x + tgt.x, 2 * h - p.y - tgt.y, p.z + tgt.z); rc.updateMatrixWorld(); rc.updateProjectionMatrix();
      this.water.mat.uniforms.uReflM.value.copy(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
      U.uClip.value = h - 0.05; gl.setRenderTarget(this.refl); gl.clear(true, true, false);
      if (p.y > h) gl.render(scene, rc);
      U.uClip.value = -999;
      this.water.mat.uniforms.uRefl.value = this.refl.texture;
    }
    camera.layers.set(LAYER.main); U.uPxH.value = this.h;
    gl.setRenderTarget(this.main); gl.clear(true, true, false); gl.render(scene, camera);
    this.proj();
    if (q.fancyWater || q.ao || q.rays) { m.lin.uniforms.uDepth.value = this.main.depthTexture; this.blit(m.lin, this.lin); }
    if (q.fancyWater) { m.copy.uniforms.uTex.value = this.main.texture; this.blit(m.copy, this.copy); }
    if (this.water) { this.water.mat.uniforms.uScene.value = this.copy.texture; this.water.mat.uniforms.uSceneZ.value = this.lin.texture; this.water.mat.uniforms.uRes.value.set(this.w, this.h); }
    camera.layers.mask = late;
    gl.setRenderTarget(this.main); gl.render(scene, camera);
    camera.layers.set(LAYER.main);
    this.post(null);
  }
  private proj() { const c = this.camera, tan = Math.tan((c.fov * Math.PI) / 360); this.m.final.uniforms.uProj.value.set(tan * c.aspect, tan, 0, 0); }
  private post(to: THREE.WebGLRenderTarget | null) {
    const { m, q, camera } = this, f = m.final.uniforms;
    const dt = this.main.depthTexture, half = this.ao;
    f.uAo.value = this.white; f.uRays.value = this.black; f.uBloom.value = this.black;
    if (q.ao) {
      m.ao.uniforms.uDepth.value = this.lin.texture; this.blit(m.ao, this.ao);
      m.aoBlur.uniforms.uDepth.value = this.lin.texture; m.aoBlur.uniforms.uTex.value = this.ao.texture; m.aoBlur.uniforms.uPx.value.set(1 / half.width, 1 / half.height); this.blit(m.aoBlur, this.ao2);
      f.uAo.value = this.ao2.texture;
    }
    if (q.rays) {
      const s = U.uSunDir.value.clone().multiplyScalar(400).add(camera.position).project(camera), front = U.uSunDir.value.dot(camera.getWorldDirection(new THREE.Vector3()));
      const k = clamp((front - 0.1) * 2) * clamp(U.uSunDir.value.y * 8 + 0.4) * clamp(2.2 - Math.max(Math.abs(s.x), Math.abs(s.y)));
      if (k > 0.01) {
        const u = m.rays.uniforms; u.uTex.value = q.fancyWater ? this.copy.texture : this.main.texture; u.uDepth.value = this.lin.texture; u.uSun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, k); u.uAspect.value = camera.aspect;
        this.blit(m.rays, this.rays); f.uRays.value = this.rays.texture;
      }
    }
    if (q.bloom) {
      const b = this.bloom, d = m.down.uniforms, up = m.up.uniforms; let src = this.main;
      for (let i = 0; i < 4; i++) { d.uTex.value = src.texture; d.uPx.value.set(1 / src.width, 1 / src.height).multiplyScalar(i ? 1 : 2); d.uThr.value = i ? 0 : 0.92; this.blit(m.down, b[i]); src = b[i]; }
      let low = b[3];
      for (let i = 2; i >= 0; i--) { up.uTex.value = low.texture; up.uAdd.value = b[i].texture; up.uPx.value.set(1 / low.width, 1 / low.height); up.uK.value = 0.9; this.blit(m.up, b[6 - i]); low = b[6 - i]; }
      f.uBloom.value = low.texture;
    }
    f.uScene.value = this.main.texture; f.uDepth.value = dt; f.uPx.value.set(1 / this.w, 1 / this.h); f.uFxaa.value = q.msaa ? 0 : 1;
    f.uCanvas.value.set(this.gl.domElement.width, this.gl.domElement.height).multiplyScalar(900 / this.gl.domElement.height);
    this.blit(m.final, to);
  }
  /** Draws the scene from another camera into a small picture. */
  snapshot(cam: THREE.PerspectiveCamera, w: number, h: number, raw = false, scene = this.scene): HTMLCanvasElement { const hdr = this.expose(cam, w, h, scene), c = this.develop(hdr, w, raw); hdr.depthTexture.dispose(); hdr.dispose(); this.gl.setRenderTarget(null); return c; }
  /** One look at the valley, developed twice: a square in colour from the middle, for the holes in the sky, and the whole as a blueprint, for the journal. They fill in when the graphics card gets round to it; `later` says when. */
  plates(cam: THREE.PerspectiveCamera, w: number, h: number, square: boolean, later: Promise<void>[]) { const hdr = this.expose(cam, w, h, this.scene), a = square ? this.develop(hdr, h, true, later) : null, b = this.develop(hdr, w, false, later); hdr.depthTexture.dispose(); hdr.dispose(); this.gl.setRenderTarget(null); return [a, b]; }
  /** How the water is to be drawn for an eye at this height: 1 from inside it, -1 from above without the means to look into it, 0 with. */
  private sea(y: number, fancy: boolean) { return U.uIce.value > 0.5 ? 0 : y < U.uWater.value - 0.02 ? 1 : fancy ? 0 : -1; }
  private expose(cam: THREE.PerspectiveCamera, w: number, h: number, scene: THREE.Scene) {
    const hdr = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    const gl = this.gl;
    cam.aspect = w / h; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); scene.updateMatrixWorld();
    const sea = U.uSea.value.w; U.uSea.value.w = scene === this.scene ? this.sea(cam.position.y, false) : 0; cam.layers.set(LAYER.main); U.uPxH.value = h; gl.setRenderTarget(hdr); gl.clear(true, true, false); gl.render(scene, cam);
    if (scene === this.scene) { this.water.fancy(false); cam.layers.set(LAYER.late); gl.setRenderTarget(hdr); gl.render(scene, cam); this.water.fancy(this.q.fancyWater); }
    U.uSea.value.w = sea; return hdr;
  }
  /** Turns what `expose` caught into a picture `cw` wide, taken from the middle. */
  private develop(hdr: THREE.WebGLRenderTarget, cw: number, raw: boolean, later?: Promise<void>[]): HTMLCanvasElement {
    const w = hdr.width, h = hdr.height, gl = this.gl, ldr = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }), f = this.m.final.uniforms, keep = [f.uFade.value, f.uFlash.value, f.uBlue.value, f.uManga.value.x];
    f.uFade.value = f.uFlash.value = f.uManga.value.x = 0; f.uBlue.value = raw ? 0 : 1; f.uAo.value = this.white; f.uRays.value = f.uBloom.value = this.black; f.uScene.value = hdr.texture; f.uDepth.value = hdr.depthTexture;
    f.uPx.value.set(1 / w, 1 / h); f.uFxaa.value = 1; f.uCanvas.value.set(w, h);
    this.blit(this.m.final, ldr);
    [f.uFade.value, f.uFlash.value, f.uBlue.value, f.uManga.value.x] = keep;
    const buf = new Uint8Array(cw * h * 4), x0 = (w - cw) >> 1, c = document.createElement('canvas'); c.width = cw; c.height = h;
    const print = () => { const x = c.getContext('2d'), img = x.createImageData(cw, h); for (let j = 0; j < h; j++) img.data.set(buf.subarray((h - 1 - j) * cw * 4, (h - j) * cw * 4), j * cw * 4); x.putImageData(img, 0, 0); };
    if (later) later.push(gl.readRenderTargetPixelsAsync(ldr, x0, 0, cw, h, buf).then(print)); else { gl.readRenderTargetPixels(ldr, x0, 0, cw, h, buf); print(); }
    ldr.dispose(); return c;
  }
  /** Marks a mesh (tree) as visible in the main view and, optionally, in shadows and reflections. */
  show(o: THREE.Object3D, opt: { shadow?: 'static' | 'dynamic'; reflect?: boolean; late?: boolean } = {}) {
    o.traverse((c: any) => {
      if (!c.isMesh && !c.isPoints && !c.isLine) return;
      c.layers.set(opt.late ? LAYER.late : LAYER.main);
      if (opt.reflect && !opt.late && !c.userData.ink) c.layers.enable(LAYER.reflect);
      if (opt.shadow && c.material?.userData?.depth) { c.layers.enable(opt.shadow === 'static' ? LAYER.castStatic : LAYER.castDynamic); if (!this.casters.includes(c)) this.casters.push(c); }
    });
    return o;
  }
}
