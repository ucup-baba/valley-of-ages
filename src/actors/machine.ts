import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, damp, lerp, smooth, TAU } from '../core/math';
import { rng } from '../core/rng';
import { model } from '../world/eraworld';
import type { Geo } from '../world/geo';
import { lantern } from '../world/props';
import { U } from '../render/uniforms';
import { COMMON } from '../render/glsl';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** The five pieces of the time crystal, in the order of the brief. */
export const SHARD_HEX = ['#c9f8ff', '#8beaf8', '#e6fdff', '#58c6de', '#a5f1fb'];
const BRASS = '#dba947', DARK = '#a87a30', RED = '#9d3a34';
/** Where the machine stands, in every age. */
export const MACHINE = { x: 0, z: 0, yaw: 0.95 };

/** One fifth of a five-sided crystal: a wedge from the axis to two outer faces. */
export function shard(g: Geo, i: number, s = 1, emit = 0.32) {
  const a0 = (i / 5) * TAU + 0.02, a1 = ((i + 1) / 5) * TAU - 0.02, R = 0.17 * s, T = V(0, 0.36 * s, 0), B = V(0, -0.27 * s, 0), P = (a: number, y = 0.03) => V(Math.cos(a) * R, y * s, Math.sin(a) * R), p = P(a0), q = P(a1), am = (a0 + a1) / 2, off = V(Math.cos(am), 0, Math.sin(am)).multiplyScalar(0.006 * s);
  for (const v of [T, B, p, q]) v.add(off); g.set('crystal', SHARD_HEX[i], 0, { emit }); g.poly([T, q, p]); g.poly([B, p, q]); g.color('#ffffff').poly([T, p, B]); g.poly([T, B, q]);
}

/** Brass, leather, one red lever and a crystal: M. Tregarron's machine for going when. */
export class Machine {
  group = new THREE.Group(); wheel: THREE.Group; rings: THREE.Group[] = []; lever: THREE.Group; shards: THREE.Group[] = []; whole: THREE.Group; stub: THREE.Group; ball = new THREE.Object3D(); seat = V(0, 0.225, 0.02);
  private bubble: THREE.Mesh; private bu = { uR: { value: 0 }, uA: { value: 0 } }; private w = 0; private a = [0.4, 1.7, 2.9]; private crystal = new THREE.Group(); private pulse = 0; lamp = { x: 0, y: 0, z: 0, k: 0.55 }; private spark = 0;
  constructor() {
    const r = rng(4242), gr = this.group, part = (f: (g: Geo) => void, x = 0, y = 0, z = 0) => { const m = model((g) => { g.wob = 0; f(g); }, r); m.position.set(x, y, z); gr.add(m); return m; };
    part((g) => this.frame(g));
    this.wheel = part((g) => this.bigWheel(g), 0, 1.3, -0.9);
    this.lever = part((g) => { g.set('brass', BRASS).rod(V(0, 0, 0), V(0, 0.7, 0), 0.016, 0.012, 8); g.at(0, 0.36, 0, () => g.torus(0.022, 0.008, 12, 5)); g.set('ceramic', '#c8322a').at(0, 0.735, 0, () => g.ball(0.047, 0.047, 0.047, 16)); }, -0.3, 0.24, 0.42); this.ball.position.set(0, 0.735, 0); this.lever.add(this.ball);
    const C = this.crystal; C.position.set(0, 3.0, -0.3); gr.add(C);
    for (let i = 0; i < 3; i++) { const m = model((g) => { const R = [0.42, 0.51, 0.6][i]; g.set('brass', [BRASS, '#e9c66a', DARK][i]).torus(R, 0.018, 44, 7); for (let k = 0; k < 8; k++) g.at(Math.cos(k * 0.785) * R, 0, Math.sin(k * 0.785) * R, () => g.ball(0.03, 0.03, 0.03, 8)); g.set('ceramic', '#1f5f8c').at(0, 0, 0, () => g.torus(R - 0.012, 0.008, 40, 5)); }, r); C.add(m); this.rings.push(m); }
    this.stub = model((g) => { g.set('crystal', '#7fa3ad').lathe([[0, -0.27], [0.1, -0.1], [0.075, -0.02], [0.03, 0.02], [0, -0.03]], 5); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.set('iron', '#4a5a66').rod(V(0, -0.27, 0), V(Math.cos(a) * 0.17, 0.03, Math.sin(a) * 0.17), 0.004, 0.003, 4); g.rod(V(Math.cos(a) * 0.17, 0.03, Math.sin(a) * 0.17), V(0, 0.36, 0), 0.003, 0.003, 4); } }, r); C.add(this.stub);
    for (let i = 0; i < 5; i++) { const m = model((g) => shard(g, i, 1, 0.3), r); C.add(m); this.shards.push(m); }
    this.whole = model((g) => { const P = (a: number) => V(Math.cos(a) * 0.178, 0.03, Math.sin(a) * 0.178); for (let i = 0; i < 5; i++) { const p = P((i / 5) * TAU), q = P(((i + 1) / 5) * TAU); g.set('crystal', SHARD_HEX[i], 0, { emit: 0.5 }); g.poly([V(0, 0.38, 0), q, p]); g.poly([V(0, -0.285, 0), p, q]); } }, r); C.add(this.whole);
    // the bubble: one bright skin with paint turning in it
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...this.bu }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: COMMON + 'uniform float uR; varying vec3 vN, vW; void main(){ vN = position; vec4 w = modelMatrix * vec4(position * uR, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: COMMON + `uniform float uA; varying vec3 vN, vW; void main(){ vec3 V = normalize(cameraPosition - vW), N = normalize(vN); float f = pow(1. - abs(dot(V, N)), 3.2), a = atan(N.z, N.x) / 6.2832;
        float y = N.y + .1 * sin(a * 12.566 + uTime * .7), n = texture2D(uPaint, vec2(a * 1. + uTime * .16, y * .42 - uTime * .03)).b, k = texture2D(uPaint, vec2(a * 2. - uTime * .21, y * .62 + uTime * .05)).b, s = smoothstep(.62, .84, n) * .8 + smoothstep(.66, .86, k) * .6;
        vec3 c = mix(vec3(.2, .66, 1.), vec3(1., .76, .34), smoothstep(-.35, .5, sin(a * 6.2832 + y * 5. + uTime * .5))); float e = (f * .5 + s * .3 * (.3 + f)) * uA; gl_FragColor = vec4(c * e * (.6 + .4 * uDay), e * .62); }` });
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 26), m); this.bubble.frustumCulled = false; this.bubble.renderOrder = 90; this.bubble.position.y = 1.5; gr.add(this.bubble); G.r.show(this.bubble, { late: true });
    gr.rotation.y = MACHINE.yaw; gr.position.set(MACHINE.x, G.terrain.h(MACHINE.x, MACHINE.z), MACHINE.z); this.setShards([]);
  }
  private frame(g: Geo) {
    g.set('brass', BRASS); // runners, like a sledge that never found any snow it liked
    for (const s of [-1, 1]) {
      g.tube([V(s * 0.6, 0.5, 1.2), V(s * 0.6, 0.42, 1.36), V(s * 0.6, 0.22, 1.36), V(s * 0.6, 0.08, 1.12), V(s * 0.6, 0.05, 0.6), V(s * 0.6, 0.05, -1.0), V(s * 0.6, 0.12, -1.26)], 0.04, 9, { rows: 26 }); g.at(s * 0.6, 0.47, 1.18, () => g.ball(0.055, 0.055, 0.055, 10)); g.at(s * 0.6, 0.13, -1.28, () => g.ball(0.05, 0.05, 0.05, 10));
      g.tube([V(s * 0.585, 0.24, 1.0), V(s * 0.6, 0.52, 0.72), V(s * 0.58, 0.62, 0.32), V(s * 0.52, 0.66, 0.05), V(s * 0.5, 0.86, -0.36), V(s * 0.58, 1.3, -0.56), V(s * 0.52, 1.95, -0.5), V(s * 0.28, 2.45, -0.36), V(s * 0.1, 2.62, -0.3)], (t) => lerp(0.026, 0.034, t), 9, { rows: 44 });
      for (const z of [0.72, 0.1, -0.7]) g.rod(V(s * 0.6, 0.06, z), V(s * 0.5, 0.19, z), 0.022); for (const [y, z] of [[0.52, 0.72], [0.86, -0.36], [1.95, -0.5]]) g.at(s * (y > 1.5 ? 0.52 : y > 0.6 ? 0.5 : 0.6), y, z, () => g.ball(0.045, 0.045, 0.045, 10));
      g.rod(V(s * 0.59, 0.07, -1.12), V(s * 0.13, 1.27, -1.06), 0.026, 0.02); g.rod(V(s * 0.57, 0.24, -0.62), V(s * 0.13, 1.27, -0.74), 0.024, 0.02);
    }
    for (const z of [0.95, 0.3, -0.42, -1.1]) g.rod(V(-0.6, 0.07, z), V(0.6, 0.07, z), 0.028); g.at(0, 1.3, -0.72, () => g.torus(0.13, 0.03, 20, 7), 0, Math.PI / 2); g.at(0, 1.3, -1.08, () => g.torus(0.13, 0.03, 20, 7), 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) g.set('wood', i % 2 ? '#8a5f3e' : '#7d5538', 0.05).at(-0.44 + i * 0.176, 0.17, 0.12, () => g.box(0.168, 0.05, 1.72, { b: 0.012 })); g.set('brass', DARK); for (const z of [0.97, -0.73]) g.at(0, 0.165, z, () => g.box(1.1, 0.065, 0.045, { b: 0.012 }));
    // the seat: buttoned, sprung, and by far the most tested part
    g.set('brass', BRASS); for (const x of [-0.25, 0.25]) for (const z of [-0.26, 0.2]) g.tube([V(x, 0.56, z), V(x * 1.12, 0.42, z), V(x * 0.98, 0.3, z), V(x * 1.15, 0.22, z)], (t) => lerp(0.028, 0.018, t), 7);
    g.set('wood', '#6d4630').at(0, 0.5, -0.04, () => g.box(0.62, 0.06, 0.56, { b: 0.02 }));
    g.set('leather', RED).at(0, 0.55, -0.03, () => g.surf(24, 16, (u, w) => { const x = (u - 0.5) * 2, z = (w - 0.5) * 2, e = (1 - Math.abs(x) ** 5) * (1 - Math.abs(z) ** 5), t = 0.012 * Math.cos(x * 9.4) * Math.cos(z * 7.8); return V(x * 0.295, 0.105 * Math.max(0, e) ** 0.4 + t * e, z * 0.265); }, { us: 0.6, vs: 0.55, ao: (u, w) => lerp(0.75, 1, 0.5 + 0.5 * Math.cos((u - 0.5) * 18.8) * Math.cos((w - 0.5) * 15.6)) }));
    const back = (u: number, w: number, off: number) => { const x = (u - 0.5) * 2, y = w * (0.86 - 0.14 * x * x), e = 1 - Math.abs(x) ** 6, t = 0.016 * Math.cos(x * 9.4 + (Math.floor(w * 5) % 2) * 0) * Math.cos(w * 24); return V(x * (0.3 + 0.03 * Math.sin(w * 3)), 0.58 + y, -0.3 - w * 0.13 + 0.09 * x * x + off * (0.055 * Math.max(0, e) ** 0.5 + t * e)); };
    g.set('leather', RED).surf(22, 18, (u, w) => back(u, w, 1), { us: 0.6, vs: 0.85, ao: (u, w) => lerp(0.72, 1, 0.5 + 0.5 * Math.cos((u - 0.5) * 18.8) * Math.cos(w * 24)) }); g.set('leather', '#7a2c28').surf(22, 18, (u, w) => back(u, w, -0.55), { us: 0.6, vs: 0.85, flip: true });
    g.set('brass', BRASS).tube(Array.from({ length: 19 }, (_, i) => { const q = i / 18, u = q < 0.28 ? 0 : q > 0.72 ? 1 : (q - 0.28) / 0.44, w = q < 0.28 ? q / 0.28 : q > 0.72 ? (1 - q) / 0.28 : 1; return back(u, w, 0).add(V(0, 0.01, 0)); }), 0.024, 8, { rows: 54 }); g.at(0, 1.47, -0.43, () => { g.ball(0.05, 0.06, 0.05, 10); });
    for (const y of [0.78, 0.96, 1.14, 1.3]) for (const x of [-0.166, 0, 0.166]) g.set('brass', '#e9c66a').at(x, y, -0.27 - (y - 0.58) * 0.15 + 0.07 * (x / 0.3) ** 2 + 0.008, () => g.ball(0.013, 0.013, 0.008, 7));
    for (const s of [-1, 1]) { g.set('brass', BRASS).tube([V(s * 0.31, 0.56, 0.2), V(s * 0.34, 0.72, 0.18), V(s * 0.34, 0.83, 0.12), V(s * 0.34, 0.84, -0.1), V(s * 0.32, 0.86, -0.3)], 0.02, 8, { rows: 16 }); g.set('leather', RED).at(s * 0.34, 0.865, -0.03, () => g.box(0.075, 0.045, 0.3, { mid: true, b: 0.018 })); }
    // the dashboard, which says a good deal and explains none of it
    g.set('brass', DARK).tube([V(0, 0.2, 0.84), V(0, 0.5, 0.9), V(0, 0.8, 0.84)], (t) => lerp(0.05, 0.03, t), 9); g.at(0, 0.92, 0.8, () => {
      g.set('wood', '#7d4f33').box(0.66, 0.34, 0.05, { mid: true, b: 0.02 }); g.set('brass', BRASS).at(0, 0, 0.03, () => g.box(0.5, 0.22, 0.012, { mid: true, b: 0.006 })); g.set('iron', '#4d3a16'); for (let i = 0; i < 3; i++) g.at(0.07 - i * 0.012, 0.05 - i * 0.05, 0.038, () => g.box([0.25, 0.22, 0.15][i], i ? 0.009 : 0.016, 0.004, { mid: true, b: 0.001 })); for (const [x, y, w, r] of [[-0.158, 0.034, 0.075, 1.05], [-0.122, 0.034, 0.075, -1.05], [-0.158, -0.034, 0.075, -1.05], [-0.122, -0.034, 0.075, 1.05], [-0.14, 0, 0.038, 0]]) g.at(x, y, 0.038, () => g.box(w, 0.007, 0.004, { mid: true, b: 0.001 }), 0, 0, r); g.set('brass', '#f0d27c'); for (const x of [-0.228, 0.228]) for (const y of [-0.088, 0.088]) g.at(x, y, 0.038, () => g.ball(0.009, 0.009, 0.006, 8));
      for (const [x, y, q, c] of [[-0.2, 0.02, 0.075, '#f3ecda'], [0, 0.03, 0.1, '#f3ecda'], [0.2, 0.02, 0.075, '#1f5f8c']] as const) g.at(x, y, -0.026, () => { g.set('ceramic', c).at(0, 0, 0, () => g.cyl(q, q, 0.014, 22, 0.004), 0, -Math.PI / 2); g.set('brass', BRASS).at(0, 0, -0.012, () => g.torus(q, 0.011, 24, 6), 0, Math.PI / 2); g.set('ceramic', '#b5342c').at(0, 0, -0.018, () => g.box(0.007, q * 1.4, 0.003, { mid: true, b: 0.001 }), 0, 0, x * 5 + 0.6); });
    }, 0, -0.42);
    g.set('brass', DARK); for (const o of [-0.06, 0.06]) g.at(-0.3 + o, 0.22, 0.42, () => g.surf(14, 1, (u, w) => { const a = lerp(0.35, Math.PI - 0.35, u), k = w ? 0.22 : 0.17; return V(0, Math.sin(a) * k, Math.cos(a) * k); }, { flip: o > 0, us: 0.6, vs: 0.1 }));
    // cradle for the crystal
    g.set('brass', BRASS).at(0, 2.6, -0.3, () => { g.lathe([[0, -0.06], [0.06, -0.05], [0.1, 0.02], [0.05, 0.06], [0.045, 0.1], [0.09, 0.14], [0, 0.13]], 16); for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * TAU; g.tube([V(Math.cos(a) * 0.05, 0.1, Math.sin(a) * 0.05), V(Math.cos(a) * 0.17, 0.2, Math.sin(a) * 0.17), V(Math.cos(a) * 0.14, 0.31, Math.sin(a) * 0.14)], (t) => lerp(0.013, 0.006, t), 6); } });
    // luggage: a lamp that is always lit, a tea caddy, and a rolled plan
    g.set('brass', DARK).tube([V(0.58, 0.55, 0.7), V(0.7, 0.86, 0.86), V(0.72, 0.98, 1.0), V(0.7, 0.92, 1.1)], 0.015, 7); g.at(0.7, 0.4, 1.1, () => lantern(g, 1, 1.05));
    g.at(0.34, 0.22, -0.52, () => { g.set('iron', '#1f5a52').box(0.24, 0.26, 0.2, { b: 0.03 }); g.set('brass', '#dcae4d').at(0, 0.26, 0, () => g.lathe([[0, 0], [0.08, 0], [0.07, 0.04], [0.02, 0.05], [0, 0.07]], 12)); g.set('leather', '#5c3b28').at(0, 0.12, 0, () => g.box(0.25, 0.035, 0.21, { mid: true, b: 0.008 })); }, 0.2);
    g.at(-0.4, 0.32, -0.5, () => { for (const [x, h] of [[0, 0.62], [0.07, 0.5]]) g.set('linen', x ? '#2d5f86' : '#efe6cf').at(x, 0, x, () => g.cyl(0.035, 0.035, h, 10, 0.004)); });
  }
  private bigWheel(g: Geo) {
    g.at(0, 0, 0, () => {
      g.set('brass', BRASS).torus(1.02, 0.046, 56, 9); g.torus(0.76, 0.024, 48, 7); g.torus(0.3, 0.02, 30, 6); g.set('ceramic', '#1f5f8c').lathe([[0.79, -0.018], [0.975, -0.018], [0.975, 0.018], [0.79, 0.018], [0.79, -0.018]], 56);
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, big = i % 2 === 0, c = Math.cos(a), s = Math.sin(a); g.set('brass', '#e9c66a'); for (const y of [-0.021, 0.021]) g.rod(V(c * (big ? 0.82 : 0.88), y, s * (big ? 0.82 : 0.88)), V(c * 0.955, y, s * 0.955), big ? 0.012 : 0.006, big ? 0.009 : 0.005, 5); if (big) { g.set('brass', BRASS).rod(V(c * 0.1, 0, s * 0.1), V(c * 0.77, 0, s * 0.77), 0.02, 0.014, 7); g.at(c * 1.07, 0, s * 1.07, () => g.ball(0.036, 0.036, 0.036, 9)); } }
      g.set('brass', DARK).at(0, -0.09, 0, () => g.lathe([[0, 0], [0.12, 0], [0.14, 0.03], [0.14, 0.15], [0.12, 0.18], [0.05, 0.18], [0.04, 0.22], [0, 0.22]], 20)); g.set('ceramic', '#c8322a').at(0, 0.13, 0, () => g.ball(0.035, 0.02, 0.035, 10));
    }, 0, Math.PI / 2);
  }
  private have: number[] = [];
  setShards(list: number[], showAll = false) { this.have = [...list]; const n = showAll ? 5 : list.length; this.whole.visible = n >= 5; this.stub.visible = n < 5; this.shards.forEach((m, i) => { m.visible = n < 5 && list.includes(i); }); }
  flash() { this.pulse = 1.6; }
  /** `speed` 0..1 how hard it is travelling, `lever` -1..1. */
  update(dt: number, speed: number, lever: number) {
    const t = G.real, full = this.have.length >= 5; this.w += dt * (0.05 + speed * 9 * (lever < -0.02 ? -1 : 1)); this.wheel.rotation.z = this.w; this.lever.rotation.x = damp(this.lever.rotation.x, lever * 0.24, 16, dt); this.pulse = damp(this.pulse, 0, 1.6, dt);
    const k = 0.25 + speed * 7 + this.pulse * 3; this.a[0] += dt * k; this.a[1] += dt * k * 0.77; this.a[2] += dt * k * 0.59; this.rings[0].rotation.set(this.a[0], 0.3, 0); this.rings[1].rotation.set(0.5, 0, this.a[1]); this.rings[2].rotation.set(1.2 + Math.sin(this.a[2] * 0.5) * 0.4, this.a[2], 0.6);
    this.crystal.position.y = 3.0 + Math.sin(t * 1.3) * 0.012; for (const m of [...this.shards, this.whole, this.stub]) { m.rotation.y = t * 0.25 + this.a[0] * 0.3; m.scale.setScalar(1 + this.pulse * 0.25); }
    const s = smooth(0, 0.12, speed), R = lerp(0.6, 3.05, s) * (1 + 0.012 * Math.sin(t * 5)); this.bubble.visible = s > 0.002; this.bu.uR.value = R; this.bu.uA.value = s; const g = this.group.position; U.uBubble.value.set(g.x, g.y + 1.5, g.z, s > 0.002 ? R : 0);
    this.spark += dt * (speed * 46 + this.pulse * 60 + (full ? 1.2 : this.have.length * 0.25)); while (this.spark > 1) { this.spark--; const a = G.fx.rand() * TAU, far = speed > 0.05 && G.fx.rand() < 0.75, q = far ? R * 0.98 : 0.3, y = far ? 1.5 + (G.fx.rand() - 0.5) * 2.6 : 3.0; const rr = far ? Math.sqrt(Math.max(0.05, q * q - (y - 1.5) ** 2)) : q; G.fx.add({ x: g.x + Math.cos(a) * rr, y: g.y + y, z: g.z + Math.sin(a) * rr, vx: -Math.sin(a) * (far ? 3 : 0.2), vz: Math.cos(a) * (far ? 3 : 0.2), vy: far ? 0.4 : 0.25, size: far ? 0.075 : 0.05, life: 0.8, kind: 2, hex: G.fx.rand() < 0.6 ? '#8beaf8' : '#ffd27a', a: 0.8, drag: 0.8, wind: 0 }); }
    this.group.updateMatrixWorld(); const l = V(0.7, 0.66, 1.1).applyMatrix4(this.group.matrixWorld); this.lamp.x = l.x; this.lamp.y = l.y; this.lamp.z = l.z; this.lamp.k = lerp(0.5, 1.4, clamp(speed + (full ? 0.1 : 0)));
  }
}
