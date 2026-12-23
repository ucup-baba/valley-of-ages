import * as THREE from 'three';
import { bodyOf } from '../actors/seafolk';
import { G, on } from '../core/g';
import { clamp, damp, dampAngle, lerp, TAU } from '../core/math';
import { flag, save } from '../core/state';
import { COMMON, FOG } from '../render/glsl';
import { Swarm } from '../render/swim';
import { U } from '../render/uniforms';
import { CATCHES, type Catch } from '../text/fishing';
import { HOUSE, POND, TANK } from '../world/era2';

interface Lodger { c: Catch; s: number; x: number; z: number; y: number; yaw: number; dir: number; rho: number; v: number; bend: number; beat: number; n: number }
const ONE = [1, 1, 1], HOME = CATCHES.filter((c) => c.era === 2 && c.body !== 'thing');
/** Water that stands still, from above and from the side; and the glass round it. */
const still = (glass: boolean, hex: string) => new THREE.ShaderMaterial({
  uniforms: { ...U, uHue: { value: new THREE.Color(hex) } }, defines: glass ? { GLASS: 1 } : {}, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: COMMON + 'varying vec3 vW, vN, vL; void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: COMMON + FOG + /* glsl */ `uniform vec3 uHue; varying vec3 vW, vN, vL; void main(){ if (uClip > -900.) discard; vec3 V = normalize(cameraPosition - vW), N = normalize(vN); float f = 1. - abs(dot(N, V)); vec3 c; float a;
    #ifdef GLASS
    float wet = smoothstep(.0, -.012, vL.y - .62), rim = smoothstep(.62, 1., f); vec2 h = normalize(V.xz), q = normalize(N.xz); float s = dot(q, vec2(h.y, -h.x)), hl = smoothstep(.035, .0, abs(s + .52)) + .55 * smoothstep(.018, .0, abs(s + .40)) + .5 * smoothstep(.03, .0, abs(s - .66));
    c = uHue * (.16 + .3 * rim) * wet + vec3(.85, 1., .98) * (rim * .42 + hl * .5) ; a = .15 * wet + rim * .34 + hl * .34; c *= .35 + .65 * uDay; a = clamp(a, 0., .8);
    #else
    vec2 p = vW.xz * 2.1; float t = uTime, w1 = texture2D(uPaint, p * .21 + t * vec2(.021, .013)).r, w2 = texture2D(uPaint, p * .27 - t * vec2(.017, -.022)).g, k = smoothstep(.06, .0, abs(w1 - w2)), r = length(vL.xz); vec3 sky = mix(uHue, vec3(.86, .97, 1.), .55); float fr = pow(f, 2.4);
    c = (uHue * .30 + vec3(.9, 1., .96) * k * .34 + sky * fr * .6) * (.3 + .7 * uDay); a = clamp(.34 + .3 * k + fr * .45, 0., .92);
    #endif
    gl_FragColor = vec4(fogged(c / max(a, .02), vW) * a, a); }`,
});

/** Where a fish ends up if one keeps it: in a stone trough in 1899, and, somehow, behind glass in 2140. */
export class Tanks {
  private fish: Lodger[] = []; private swarms: Record<string, Swarm> = {}; private pond = new THREE.Mesh(new THREE.CircleGeometry(1.02, 40).rotateX(-Math.PI / 2), still(false, '#3f8f96')); private top = new THREE.Mesh(new THREE.CircleGeometry(0.865, 40).rotateX(-Math.PI / 2), still(false, '#4fb8c0')); private glass = new THREE.Mesh(new THREE.CylinderGeometry(0.875, 0.875, 1.46, 48, 1, true), still(true, '#7fe0e4')); private era = -1; private air = 0; private seen = 0;
  get kept(): Record<string, number> { return save.f.kept ?? {}; }
  init() {
    for (const m of [this.pond, this.top, this.glass]) { m.visible = false; m.renderOrder = 70; G.r.show(m, { late: true }); G.r.scene.add(m); } this.glass.renderOrder = 72; this.pond.position.set(POND[0], G.eras[2].h(...POND) + 0.4, POND[1]); const f = G.eras[3].h(HOUSE.x, HOUSE.z) + 0.55; this.glass.position.set(TANK[0], f + 0.58 + 0.73, TANK[1]); this.top.position.set(TANK[0], f + 0.58 + 0.73 + 0.62, TANK[1]);
    on('kept', () => (this.era = -1)); on('arrive', () => (this.era = -1));
  }
  private stock(e: number) { this.era = e; this.seen = 0; const R = e === 2 ? 1.0 : 0.86, y0 = e === 2 ? this.pond.position.y - 0.26 : this.top.position.y - 1.08, kept = this.kept; this.fish = HOME.filter((c) => kept[c.id]).map((c, i, l) => { const L = bodyOf(c.body).L, s = Math.min(kept[c.id], (R * 1.3) / L), big = L * s, rho = clamp(R - 0.14 - big * 0.18 - (i % 2) * 0.12, 0.3, R), a = (i / l.length) * TAU; return { c, s, x: Math.cos(a) * rho, z: Math.sin(a) * rho, y: y0 + (e === 2 ? (i % 3) * 0.07 : (0.95 * i) / Math.max(1, l.length - 1)), yaw: 0, dir: i % 3 === 2 ? -1 : 1, rho, v: lerp(0.34, 0.2, clamp(big)), bend: 0, beat: i * 2, n: i }; }); }
  update(dt: number) {
    const e = G.era, P = G.player.pos, here = (e === 2 || (e === 3 && !!flag('buried'))) && !G.travel?.moving, [cx, cz] = e === 2 ? POND : TANK, d = Math.hypot(P.x - cx, P.z - cz), near = here && d < 34; this.pond.visible = near && e === 2; this.top.visible = this.glass.visible = near && e === 3;
    if (!near) { if (this.era >= 0) { this.era = -1; this.fish = []; for (const s of Object.values(this.swarms)) { s.begin(); s.end(); } } return; } if (this.era !== e) { for (const s of Object.values(this.swarms)) { s.begin(); s.end(); } this.stock(e); } const R = e === 2 ? 1.0 : 0.86, call = d > R && d < R + 1.75 && Math.abs(P.y - this.pondY(e)) < 1.6, to = Math.atan2(P.x - cx, P.z - cz), N = this.fish.length;
    for (const f of this.fish) { // round and round; but somebody they know has come to look
      const l = bodyOf(f.c.body).L * f.s; let tx: number, tz: number, v = f.v, face: number | null = null; if (call) { const a = to + (f.n - (N - 1) / 2) * 0.5, r = Math.max(0, R - 0.1 - l * 0.52); tx = Math.sin(a) * r; tz = Math.cos(a) * r; v = 0.75; face = Math.atan2(P.x - cx - f.x, P.z - cz - f.z); } else { const a = Math.atan2(f.z, f.x) + f.dir * 0.75, r = f.rho; tx = Math.cos(a) * r; tz = Math.sin(a) * r; }
      const dx = tx - f.x, dz = tz - f.z, q = Math.hypot(dx, dz), go = call ? Math.min(v, q * 2.6) : v, want = call && q < 0.3 ? face! : Math.atan2(dx, dz); f.yaw = dampAngle(f.yaw, want, call ? 5 : 3.2, dt); if (q > 0.01) { f.x += (dx / q) * go * dt; f.z += (dz / q) * go * dt; } f.bend = damp(f.bend, call ? 0 : (-f.dir * f.s) / (2 * Math.max(0.34, f.rho)), 2.5, dt); f.beat += dt * (2.6 + go * 11);
      const s = (this.swarms[f.c.body] ??= (() => { const o = new Swarm(bodyOf(f.c.body), 1, { value: 1 }); G.r.scene.add(o.group); return o; })()); s.begin(); s.add(false, cx + f.x, f.y + 0.02 * Math.sin(G.time * 0.9 + f.n), cz + f.z, f.s, f.yaw, 0.05 * Math.sin(G.time * 0.7 + f.n * 2), 0, f.bend, f.beat, 0.8, ONE); s.end();
    }
    if (e === 3 && d < 12 && (this.air -= dt) < 0) { this.air = 0.28 + Math.random() * 0.5; const y = this.top.position.y - 1.2; G.fx.add({ x: cx + 0.42, y, z: cz - 0.36, vx: 0, vy: 0.5, vz: 0, size: 0.018 + Math.random() * 0.02, life: 2.1, kind: 11, hex: '#eafffb', a: 0.9, g: 0 }); }
    if (e === 3 && N && d < 4.2 && (this.seen += dt) > 0.5) { G.story.think('tank'); G.side.done('keepfish'); }
  }
  private pondY(e: number) { return e === 2 ? this.pond.position.y - 0.4 : this.top.position.y - 1.93; }
}
