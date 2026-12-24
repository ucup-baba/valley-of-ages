/**
 * The camera of the film. It runs inside the page of the game: every picture is taken several times through slightly
 * different corners of the lens and laid over itself, which softens what is out of focus and smooths every edge. After that
 * come the bars, the lettering and the grain, and the finished picture goes to whoever is collecting them.
 */
(() => {
  const VS = `#version 300 es
  out vec2 v; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); v = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
  const ADD = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uTex; uniform float uW;
  void main(){ vec3 c = texture(uTex, v).rgb; o = vec4(pow(c, vec3(2.2)) * uW, uW); }`;
  // Six pictures of the same place in strips; each comes in from above or below, along its own edges, and brings its picture with it.
  const STRIP = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uP[6]; uniform float uK[6], uW, uPx;
  vec3 look(int i, vec2 p){ p.y = 1. - p.y; if (i == 0) return texture(uP[0], p).rgb; if (i == 1) return texture(uP[1], p).rgb; if (i == 2) return texture(uP[2], p).rgb; if (i == 3) return texture(uP[3], p).rgb; if (i == 4) return texture(uP[4], p).rgb; return texture(uP[5], p).rgb; }
  void main(){
    const float LEAN = .22, N = 6.; float s = (v.x * 2. - (v.y - .5) * LEAN) * N * .5, d = 1.; int i = int(clamp(floor(s), 0., N - 1.)); vec3 c = look(2, v);
    for (int j = 0; j < 6; j++) { if (j == 2) continue; float k = uK[j]; if (k <= 0.) continue; float up = (j % 2 == 0 ? 1. : -1.) * (1. - k) * 1.06; vec2 q = v - vec2(up * LEAN * .5, up); float a = s - float(j), in_ = step(0., q.y) * step(q.y, 1.);
      float l = j == 0 ? 9. : a, r = j == 5 ? 9. : 1. - a; if (j == 0) r = 1. - a; if (a > -.02 && a < 1.02 || (j == 0 && a <= 0.) || (j == 5 && a >= 1.)) { if (in_ > 0. && (a >= 0. || j == 0) && (a < 1. || j == 5)) { c = look(j, q); } }
      float e = min(abs(l), abs(r)) / N * 2.; if (in_ > 0.) d = min(d, e); d = k < 1. && a > 0. && a < 1. ? min(d, min(abs(q.y), abs(1. - q.y)) * 1.) : d; }
    float g = 1. - smoothstep(uPx * 3.2, uPx * 4.4, d), h = 1. - smoothstep(uPx * 5., uPx * 11., d); c = mix(c * (1. - .45 * h), vec3(.955, .945, .9), g); o = vec4(pow(c, vec3(2.2)) * uW, uW);
  }`;
  // `v` runs downwards here, because films are written from the top
  const END = `#version 300 es
  precision highp float; in vec2 v; out vec4 o; uniform sampler2D uSum, uInk; uniform vec2 uSize; uniform vec4 uA, uB, uC; uniform vec3 uTint, uFlash; uniform float uSeed;
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec3 take(vec2 p){ vec4 s = texture(uSum, p); return pow(max(s.rgb / max(s.a, 1e-4), 0.), vec3(1. / 2.2)); }
  void main(){
    // uA: vignette, grain, contrast, saturation; uB: zoom, shake x, shake y, split; uC: black, white, exposure, bars
    vec2 p = vec2(v.x, 1. - v.y), c = p - .5; vec2 q = c / uB.x + .5 + uB.yz; vec3 col;
    if (uB.w > 0.) { vec2 d = c * uB.w; col = vec3(take(q + d).r, take(q).g, take(q - d).b); } else col = take(q);
    col *= uC.z; float l = dot(col, vec3(.299, .587, .114)); col = mix(vec3(l), col, uA.w); col = mix(col, col * col * (3. - 2. * col), uA.z); col *= uTint;
    float r = length(c * vec2(1.05, .95)); col *= 1. - uA.x * smoothstep(.34, .86, r);
    vec2 px = floor(v * uSize); col += (hash(px + uSeed) - .5) * uA.y * (1. - .6 * l);
    col = mix(col, uFlash, uC.y); col *= 1. - uC.x; if (abs(c.y) > .5 - uC.w) col = vec3(0.);
    vec4 ink = texture(uInk, v); col = col * (1. - ink.a) + ink.rgb; o = vec4(col, 1.);
  }`;
  class Lens {
    constructor(w, h) {
      this.w = w; this.h = h; const c = (this.c = document.createElement('canvas')); c.width = w; c.height = h; const g = (this.g = c.getContext('webgl2', { antialias: false, alpha: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })); if (!g.getExtension('EXT_color_buffer_float')) throw Error('no float buffers'); g.getExtension('EXT_float_blend');
      const prog = (f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, f]]) { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(q)); g.attachShader(p, q); } g.linkProgram(p); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u }; };
      const tex = (f) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, f], [g.TEXTURE_MAG_FILTER, f], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; };
      this.prog = prog; this.tex = tex; this.add_ = prog(ADD); this.end_ = prog(END); this.src = tex(g.LINEAR); this.sum = tex(g.LINEAR); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA16F, w, h); this.fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.sum, 0);
      this.inkT = tex(g.LINEAR); this.ink = document.createElement('canvas'); this.ink.width = w; this.ink.height = h; this.x = this.ink.getContext('2d'); this.fresh = true; g.bindVertexArray(g.createVertexArray()); this.out = new Uint8Array(w * h * 4);
    }
    begin() { const g = this.g; g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); }
    /** One look through the lens. */
    add(canvas, w = 1) { const g = this.g; g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.viewport(0, 0, this.w, this.h); g.useProgram(this.add_.p); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.src); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, canvas); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.uniform1i(this.add_.u.uTex, 0); g.uniform1f(this.add_.u.uW, w); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.BLEND); }
    /** Hands in one of six finished pictures … */
    plate(i, px) { const g = this.g; if (!this.strip_) { this.strip_ = this.prog(STRIP); this.plates = Array.from({ length: 6 }, () => this.tex(g.LINEAR)); } g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.plates[i]); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, this.w, this.h, 0, g.RGBA, g.UNSIGNED_BYTE, px); }
    /** … and lays them side by side; `k` says how far each of them has come. */
    strips(k, w = 1) { const g = this.g, u = this.strip_.u; g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.viewport(0, 0, this.w, this.h); g.useProgram(this.strip_.p); this.plates.forEach((t, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); }); g.uniform1iv(u['uP[0]'], [0, 1, 2, 3, 4, 5]); g.uniform1fv(u['uK[0]'], k); g.uniform1f(u.uW, w); g.uniform1f(u.uPx, 1 / 960); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.BLEND); g.activeTexture(g.TEXTURE0); }
    /** The finished picture. */
    end(o = {}, read = true) {
      const g = this.g, u = this.end_.u; g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.w, this.h); g.useProgram(this.end_.p); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.sum); g.uniform1i(u.uSum, 0); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.inkT); if (this.fresh) { g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, this.ink); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); this.fresh = false; } g.uniform1i(u.uInk, 1); g.activeTexture(g.TEXTURE0);
      g.uniform2f(u.uSize, this.w, this.h); g.uniform4f(u.uA, o.vig ?? 0.42, o.grain ?? 0.018, o.con ?? 0.22, o.sat ?? 1.06); g.uniform4f(u.uB, o.zoom ?? 1, o.sx ?? 0, o.sy ?? 0, o.split ?? 0); g.uniform4f(u.uC, o.black ?? 0, o.white ?? 0, o.exp ?? 1, o.bars ?? 0); g.uniform3f(u.uTint, ...(o.tint ?? [1, 1, 1])); g.uniform3f(u.uFlash, ...(o.flash ?? [1, 0.985, 0.94])); g.uniform1f(u.uSeed, o.seed ?? 0); g.drawArrays(g.TRIANGLES, 0, 3); if (read) g.readPixels(0, 0, this.w, this.h, g.RGBA, g.UNSIGNED_BYTE, this.out); return this.out;
    }
  }
  window.Lens = Lens;
})();
