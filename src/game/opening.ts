import * as THREE from 'three';
import { emit, G } from '../core/g';
import { clamp, ease, lerp, smooth, TAU } from '../core/math';
import { rng } from '../core/rng';
import { save, writeSave } from '../core/state';
import { SHARD_HEX, shard as shardGeo } from '../actors/machine';
import { AT } from '../world/layout';
import { model } from '../world/eraworld';
import { after } from './interact';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Pictures of the ages: for the holes in the sky, and for the journal. */
export const glimpse: Record<number, HTMLCanvasElement> = {}, engraving: Record<number, HTMLCanvasElement> = {};
const VIEW: Record<number, number[]> = { 0: [34, 9, 26, 62, 15, -44, 50], 1: [-22, 6.5, 2, -40, 4.4, -14, 46], 2: [-14, 8, 16, -48, 6, -20, 46], 3: [8, 9, 12, -46, 14, -26, 50], 4: [-10, 6, -2, -47, 7, -19, 42], 5: [10, 8, 4, -36, 3, 60, 50] };
/** Takes the picture of one age between two frames, and puts everything back. The canvas fills in a moment later. */
export function takeGlimpse(e: number) {
  const R = G.r, cam = new THREE.PerspectiveCamera(50, 1, 0.1, 900), was = G.era, eye = G.eye, v = VIEW[e], later: Promise<void>[] = [], go = (i: number) => { G.world.setEra(i); G.enterEra(i); G.cast.settle(true); };
  go(e); if (e !== was) emit('near', e); G.cast.update(0.016); G.eye = v; G.draw(true); cam.position.set(v[0], v[1], v[2]); cam.lookAt(v[3], v[4], v[5]); cam.fov = v[6]; const [a, b] = R.plates(cam, 460, 256, e !== 5 && e !== 2, later); if (a) glimpse[e] = a; engraving[e] = b; void Promise.allSettled(later); G.eye = eye; go(was);
}
interface Hole { m: THREE.Mesh; u: Record<string, { value: any }>; at: THREE.Vector3; e: number; t0: number }
/** Six and a bit seconds of things going wrong. */
export class Opening {
  private holes: Hole[] = []; private bits: { m: THREE.Object3D; i: number; t0: number; a: THREE.Vector3; b: THREE.Vector3 }[] = []; private group = new THREE.Group(); private t = -1;
  private build() {
    if (this.group.parent) return; G.r.scene.add(this.group); const y = G.terrain.h(0, 0), at: Record<number, THREE.Vector3> = { 0: V(-4.6, y + 6.4, -2.4), 1: V(-1.7, y + 8.6, -3.6), 3: V(2.2, y + 8.3, -3.2), 4: V(4.9, y + 5.9, -1.6) };
    for (const e of [0, 1, 3, 4]) { const tex = new THREE.CanvasTexture(glimpse[e] ?? document.createElement('canvas')); tex.colorSpace = THREE.NoColorSpace; const u = { uTex: { value: tex }, uK: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(SHARD_HEX[e]) } }; const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vQ; void main(){ vQ = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform sampler2D uTex; uniform float uK, uT; uniform vec3 uC; varying vec2 vQ; void main(){ float r = length(vQ), a = atan(vQ.y, vQ.x), R = uK * (.78 + .02 * sin(a * 7. + uT * 9.) + .014 * sin(a * 13. - uT * 14.)); if (uK < .01 || r > 1.) discard; vec2 q = vQ / max(uK, .05); float in_ = smoothstep(R + .008, R - .03, r); vec3 t = texture2D(uTex, q * .5 * (1. - .12 * smoothstep(.3, .8, length(q))) + .5).rgb; t = pow(t, vec3(2.2)) * 1.25; float rim = exp(-abs(r - R) * 26. / max(uK, .2)), halo = exp(-max(r - R, 0.) * 9.) * smoothstep(1., .8, r); vec3 c = t * in_ + uC * (rim * 2.6 + halo * .55 * (1. - in_)); gl_FragColor = vec4(c, max(in_, clamp(rim + halo * .5 * (1. - in_), 0., 1.))); }` })); m.position.copy(at[e]); m.visible = false; m.lookAt(3.2, y + 1.6, 7.4); G.r.show(m, { late: true }); this.group.add(m); this.holes.push({ m, u, at: at[e], e, t0: 0.2 + this.holes.length * 0.14 }); }
    for (let i = 0; i < 5; i++) { const m = model((g: any) => { g.wob = 0; shardGeo(g, i, 1.5, 0.9); }, rng(9), 'none', false); m.visible = false; this.group.add(m); this.bits.push({ m, i, t0: 0.05 + i * 0.05, a: V(0, y + 3, 0), b: i === 2 ? V(AT.island[0], 3, AT.island[1]) : at[i].clone() }); }
  }
  private clear() { for (const h of this.holes) { h.m.visible = false; (h.m.material as THREE.ShaderMaterial).dispose(); h.m.geometry.dispose(); h.u.uTex.value.dispose(); } for (const b of this.bits) b.m.visible = false; this.group.removeFromParent(); this.t = -1; }
  private fly(dt: number) { // pieces and holes, on their own clock
    if (this.t < 0) return; const t0 = this.t; this.t += dt; const t = this.t, F = G.fx;
    for (const h of this.holes) { const q = t - h.t0, k = smooth(0, 0.45, q) * smooth(2.35, 1.95, q); h.m.visible = k > 0.01; h.u.uK.value = k * (1 + 0.12 * Math.exp(-Math.max(0, q - 1.5) * 9) * (q > 1.5 ? 1 : 0)); h.u.uT.value = t; if (q >= 2.0 && q - dt < 2.0) { emit('portal', h.at); F.burst(24, { x: h.at.x, y: h.at.y, z: h.at.z, size: 0.07, life: 0.9, kind: 2, hex: SHARD_HEX[h.e], a: 1 }, 0.4, 3); } }
    for (const b of this.bits) { const T = b.i === 2 ? 3.0 : 1.55, q = clamp((t - b.t0) / T); b.m.visible = t >= b.t0 && q < 1; if (!b.m.visible) { if (q >= 1 && t0 - b.t0 < T && b.i === 2) { emit('splash', b.b.x + 4, b.b.z - 3, 1.6); F.burst(50, { x: b.b.x, y: 3, z: b.b.z, size: 0.3, life: 1.6, kind: 2, hex: SHARD_HEX[2], a: 1, vy: 6, g: 5 }, 1, 5); } continue; } const p = b.m.position, k = b.i === 2 ? q : ease(q); if (b.i === 2) { p.lerpVectors(b.a, b.b, k); p.y = lerp(b.a.y, b.b.y, k) + Math.sin(k * Math.PI) * 17; } else { const a = b.i * 1.3 + k * TAU * 0.8, r = 1.7 * Math.sin(k * Math.PI); p.lerpVectors(b.a, b.b, k).add(V(Math.cos(a) * r, Math.sin(k * Math.PI) * 0.9, Math.sin(a) * r)); } b.m.rotation.set(t * 5 + b.i, t * 7, t * 3); b.m.scale.setScalar(b.i === 2 ? lerp(1, 3.4, smooth(0.15, 0.6, q)) : lerp(1, 0.5, smooth(0.8, 1, q))); for (let n = 0; n < 2; n++) F.add({ x: p.x, y: p.y, z: p.z, vx: (F.rand() - 0.5) * 0.5, vy: (F.rand() - 0.5) * 0.5, vz: (F.rand() - 0.5) * 0.5, size: b.i === 2 ? 0.3 : 0.12, life: 0.8, kind: 2, hex: SHARD_HEX[b.i], a: 1 }); }
  }
  play(done: () => void) {
    this.build(); const P = G.player, M = G.machine, y = G.terrain.h(0, 0), tall = innerWidth / innerHeight < 0.8, k = tall ? 1.35 : 1, a = 0.35; this.t = -1; M.setShards([0, 1, 2, 3, 4]); P.carry(null); P.sit({ obj: M.group, pos: M.seat.clone(), yaw: 0, h: 0.44 }); P.t = 1; let banged = false;
    const bang = () => { if (banged) return; banged = true; G.travel.speed = 0; M.setShards([]); G.r.fx.flash.value = 1; G.cam.shakeAmt = 1.4; this.t = 0; emit('bang', V(0, y + 3, 0)); const F = G.fx; F.burst(20, { x: 0, y: y + 2.6, z: -0.4, size: 0.34, grow: 0.9, life: 1.5, a: 0.34, hex: '#e6e2dc', vy: 1.1 }, 0.5, 1.7); F.burst(60, { x: 0, y: y + 3, z: 0, size: 0.06, life: 1.2, kind: 2, hex: '#ffd27a', a: 1, vy: 2, g: 6 }, 0.3, 6); };
    const out = () => { P.human.feel('surprise', 2.6); P.stand(1.9, 3.3, G.terrain.h(1.9, 3.3)); P.yaw = Math.atan2(AT.island[0] - 1.9, AT.island[1] - 3.3); };
    G.scene.play([
      { t: 2.0, blend: 1.2, shot: { pos: V(Math.sin(a) * 6.4 * k, y + 2.0, Math.cos(a) * 6.4 * k), look: V(0, y + 1.7, 0), fov: 42 }, run: () => emit('spool'), tick: (q) => { if (!banged) G.travel.speed = q * q * 0.95; } },
      { t: 2.65, blend: 0, shot: { pos: V(3.2 * k, y + 1.5, 7.4 * k), look: V(0.2, y + 4.9, 0), fov: tall ? 50 : 56 }, run: bang, tick: (_q, dt) => this.fly(dt) },
      { t: 1.55, blend: 0, shot: { pos: V(6.2, y + 3.0, -4.4), look: V(-15, y + 4.6, 26), fov: 46 }, run: out, tick: (_q, dt) => this.fly(dt) },
      { t: 1.5, blend: 0, shot: { pos: V(1.9 - 1.9 * k, G.terrain.h(1.9, 3.3) + 1.55, 3.3 + 2.3 * k), look: V(1.95, G.terrain.h(1.9, 3.3) + 1.32, 3.3), fov: 36 }, tick: (_q, dt) => { const F = G.fx; if (F.rand() < dt * 14) F.add({ x: P.pos.x + (F.rand() - 0.5) * 0.2, y: P.pos.y + 1.68, z: P.pos.z, vy: 0.5, size: 0.08, grow: 0.22, life: 1.1, a: 0.35, hex: '#8f8b90' }); } },
    ], () => { bang(); this.clear(); M.setShards(save.shards); out(); G.cam.yaw = P.yaw + Math.PI - 0.25; G.cam.pitch = 0.16; G.travel.speed = 0; writeSave(); done(); after(0.7, () => { G.story.think('start'); G.story.think('start2', { delay: 0.1 }); }); }, 1.2);
  }
}
