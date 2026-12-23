import * as THREE from 'three';
import { G } from '../core/g';
import { U } from './uniforms';
import { COMMON, FOG } from './glsl';
import { swimSkin } from './hero';

/**
 * Whatever swims is drawn many at a time from one shape. Every point of the shape knows how it moves (`aMove`): how far to the side,
 * how far up, how late, and how much it opens and shuts; every animal knows where it is and how fast its heart is going.
 */
const MOVE = /* glsl */ `
attribute vec4 aCol, aMat, aMove, iPos, iDir, iLive; attribute vec3 iTint; uniform float uGrow; uniform vec2 uNeck;
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec4 vCol; varying vec3 vRest; flat varying vec4 vMat;
#ifdef INK
uniform float uPxH, uInkW;
#endif
void main(){
  vec3 p = position, n = normal; float s = sin(iLive.x - aMove.z) * iLive.y; vRest = p; vCol = aCol; vMat = aMat; vUv = uv / 256.; if (aMat.w < 2.5 || aMat.w > 3.5) vCol.rgb *= iTint;
  p.xz *= 1. + aMove.w * s; p.x += aMove.x * s + iDir.w * p.z * p.z; p.y += aMove.y * s + iLive.z * p.z * max(p.z, 0.); n.z -= n.x * iDir.w * 2. * p.z;
  if (iLive.w != 0.) { // a head that looks where the body is not going
    float a = iLive.w * smoothstep(uNeck.x, uNeck.y, p.z), c = cos(a), q = sin(a), z0 = mix(uNeck.x, uNeck.y, .4), y = p.y, z = p.z - z0; p.y = y * c - z * q; p.z = z0 + z * c + y * q; n.yz = vec2(n.y * c - n.z * q, n.z * c + n.y * q);
  }
  float cy = cos(iDir.x), sy = sin(iDir.x), cp = cos(iDir.y), sp = sin(iDir.y), cr = cos(iDir.z), sr = sin(iDir.z);
  mat3 R = mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy) * mat3(1., 0., 0., 0., cp, sp, 0., -sp, cp) * mat3(cr, sr, 0., -sr, cr, 0., 0., 0., 1.);
  vN = normalize(R * n); vec4 w4 = vec4(R * p * (iPos.w * uGrow) + iPos.xyz, 1.);
  #ifdef INK
  { float d = distance(cameraPosition, w4.xyz), k = 2. * d / (projectionMatrix[1][1] * uPxH); w4.xyz += vN * min(k * uInkW, .0075 + .003 * iPos.w) * (1. - aMat.y / 255.) * smoothstep(30., 14., d); }
  #endif
  #ifdef SHADE // seen through ice there is only the dark shape of it
  w4.y = uWater + .02;
  #endif
  vW = w4.xyz; gl_Position = projectionMatrix * viewMatrix * w4;
}
`;
export type Pattern = [kind: number, a: number, b: number, c: number, hex: string, strength?: number];
export interface Marks { pat?: Pattern[]; /** z, y, radius, strength of the gill cover's line */ gill?: [number, number, number, number]; /** height, length and curve of the mouth */ lips?: [number, number, number]; /** colour of the edge of the fins */ hem?: [string, number] }
/** A shape that can swim: near and far, and what is painted on it. */
export interface Body { id: string; /** Length in metres. */ L: number; near: THREE.BufferGeometry; far: THREE.BufferGeometry; marks: Marks; /** From where to where along it the neck bends, in metres. */ neck?: [number, number]; jelly?: boolean; /** How many times its length it can still be told from its outline. */ sharp?: number }

const v4 = () => new THREE.Vector4(0, 0, 0, 0), lin = (hex: string) => new THREE.Color(hex), CAP = 4;
/** All the animals of one shape in one age. Filled anew every frame with those worth drawing. */
export class Swarm {
  group = new THREE.Group(); private sets: { a: Float32Array[]; at: THREE.InstancedBufferAttribute[]; g: THREE.InstancedBufferGeometry; n: number }[] = []; private skin: ReturnType<typeof swimSkin>;
  constructor(public body: Body, max: number, grow: { value: number }, /** Under ice: only shadows. */ shade = false) {
    const M = body.marks, P = M.pat ?? [], u: Record<string, THREE.IUniform> = {
      uGrow: grow, uNeck: { value: new THREE.Vector2(...(body.neck ?? [0, 1])) }, uLen: { value: body.L }, uPat: { value: Array.from({ length: 6 }, (_, i) => (P[i] ? new THREE.Vector4(P[i][0], P[i][1], P[i][2], P[i][3]) : v4())) }, uPatC: { value: Array.from({ length: 6 }, (_, i) => { if (!P[i]) return v4(); const c = lin(P[i][4]); return new THREE.Vector4(c.r, c.g, c.b, P[i][5] ?? 1); }) },
      uGill: { value: M.gill ? new THREE.Vector4(...M.gill) : v4() }, uLips: { value: M.lips ? new THREE.Vector4(0, M.lips[0], M.lips[1], M.lips[2]) : v4() }, uHemC: { value: M.hem ? new THREE.Vector4(...lin(M.hem[0]).toArray(), M.hem[1]) : v4() },
    };
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, o: Parameters<typeof G.r.show>[1]) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; G.r.show(q, o); this.group.add(q); return q; };
    const near = this.set(body.near, max), far = this.set(body.far, max);
    if (shade) { const m = new THREE.ShaderMaterial({ defines: { SHADE: 1 }, uniforms: { ...U, uGrow: grow, uNeck: u.uNeck }, vertexShader: COMMON + MOVE, transparent: true, depthWrite: false, stencilWrite: false, fragmentShader: COMMON + FOG + /* glsl */ `uniform float uIce; varying vec3 vW, vN; varying vec4 vCol; void main(){ // only where the ice is clear: not under the old snow, nor under a crack
      vec2 p = vW.xz; float dr = smoothstep(.46, .62, texture2D(uPaint, p * .021 + .1).r + (texture2D(uPaint, p * vec2(.05, .16)).b - .5) * .35), e = smoothstep(.28, .20, texture2D(uPaint, p * .055).g); gl_FragColor = vec4(fogged(vec3(.07, .16, .25) * uDay, vW), .62 * smoothstep(.0, .8, vN.y) * (1. - max(dr * .95, e * .8)) * uIce * vCol.a); }` }); for (const g of [near, far]) mesh(g, m, { late: true }).renderOrder = 61; return; }
    this.skin = swimSkin(MOVE, u, body.jelly); mesh(near, this.skin.mat, { shadow: 'dynamic' }); mesh(far, this.skin.mat, { shadow: 'dynamic' }); if (!body.jelly) mesh(near, this.skin.ink, {}).userData.ink = true;
  }
  private set(src: THREE.BufferGeometry, max: number) {
    const g = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); const a = [CAP, CAP, CAP, 3].map((k) => new Float32Array(max * k)), at = a.map((q, i) => { const t = new THREE.InstancedBufferAttribute(q, i < 3 ? CAP : 3); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(['iPos', 'iDir', 'iLive', 'iTint'][i], t); return t; });
    g.instanceCount = 0; this.sets.push({ a, at, g, n: 0 }); return g;
  }
  begin() { for (const s of this.sets) s.n = 0; }
  add(far: boolean, x: number, y: number, z: number, size: number, yaw: number, pitch: number, roll: number, bend: number, beat: number, amp: number, tint: readonly number[], lift = 0, nod = 0) {
    const s = this.sets[far ? 1 : 0], i = s.n * 4, [P, D, L, T] = s.a; if (i >= P.length) return; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = size; D[i] = yaw; D[i + 1] = pitch; D[i + 2] = roll; D[i + 3] = bend; L[i] = beat; L[i + 1] = amp; L[i + 2] = lift; L[i + 3] = nod; T[s.n * 3] = tint[0]; T[s.n * 3 + 1] = tint[1]; T[s.n * 3 + 2] = tint[2]; s.n++;
  }
  end() { let any = false; for (const s of this.sets) { s.g.instanceCount = s.n; if (s.n) { any = true; s.at.forEach((t, i) => { t.clearUpdateRanges(); t.addUpdateRange(0, s.n * (i < 3 ? 4 : 3)); t.needsUpdate = true; }); } } this.group.visible = any; }
}
