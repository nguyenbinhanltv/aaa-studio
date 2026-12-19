// Building blocks for HIYUKI's katana skill effects (src/studio/hiyuki-katana). Everything here is drawn as a function of
// the clip frame, so a seek shows the same picture as playback: no simulation state, seeded randoms only.
// Additive colours run above 1 so the host's bloom (threshold 1.77) catches the cores and leaves the bodies soft.
import * as T from "three";

export const H = 1.62; // HIYUKI's height: the layer table (work/vfx-ref/hiyuki/ue-katana-iai/layers.md) is in H
export const ICE = new T.Color(0.55, 0.8, 1.0);
export const GLOW = new T.Color(0.3, 0.5, 1.0);
export const WHITE = new T.Color(1, 1, 1);
export const GOLD = new T.Color(1.0, 0.75, 0.42);

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 0 before birth, 1 at peak, 0 at end: a quick rise and an eased fall. */
export function env(f: number, birth: number, peak: number, end: number, fall = 1.6) {
  if (f <= birth || f >= end) return 0;
  if (f < peak) return smooth(birth, peak, f);
  return Math.pow(1 - (f - peak) / (end - peak), fall);
}
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const add = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false } as const;

// ---- camera-facing ribbon through a list of points
const RIBBON_V = /* glsl */ `
attribute vec3 tangentDir; attribute float side; attribute float w; attribute float a;
varying float vSide; varying float vA;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 t = normalize((modelViewMatrix * vec4(tangentDir, 0.0)).xyz + 1e-5);
  vec3 o = normalize(cross(t, normalize(mv.xyz)));
  mv.xyz += o * side * w;
  vSide = side; vA = a;
  gl_Position = projectionMatrix * mv;
}`;
const RIBBON_F = /* glsl */ `
uniform vec3 uCore; uniform vec3 uGlow; uniform float uI;
varying float vSide; varying float vA;
void main(){
  float v = abs(vSide);
  float core = smoothstep(0.42, 0.0, v);
  float glow = pow(1.0 - v, 2.2);
  vec3 c = (uGlow * glow * 0.9 + uCore * core * 2.6) * uI * vA;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Ribbon {
  readonly mesh: T.Mesh;
  private pos: Float32Array;
  private tan: Float32Array;
  private wid: Float32Array;
  private alp: Float32Array;
  readonly mat: T.ShaderMaterial;
  constructor(
    readonly n: number,
    core = ICE,
    glow = GLOW,
  ) {
    const g = new T.BufferGeometry();
    this.pos = new Float32Array(n * 6);
    this.tan = new Float32Array(n * 6);
    this.wid = new Float32Array(n * 2);
    this.alp = new Float32Array(n * 2);
    const side = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) (side[2 * i] = -1), (side[2 * i + 1] = 1);
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = 2 * i;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    g.setAttribute("position", new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute("tangentDir", new T.BufferAttribute(this.tan, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute("side", new T.BufferAttribute(side, 1));
    g.setAttribute("w", new T.BufferAttribute(this.wid, 1).setUsage(T.DynamicDrawUsage));
    g.setAttribute("a", new T.BufferAttribute(this.alp, 1).setUsage(T.DynamicDrawUsage));
    this.mat = new T.ShaderMaterial({
      vertexShader: RIBBON_V,
      fragmentShader: RIBBON_F,
      uniforms: { uCore: { value: core.clone() }, uGlow: { value: glow.clone() }, uI: { value: 1 } },
      side: T.DoubleSide,
      ...add,
    });
    this.mesh = new T.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  /** Fill from point i = 0..n-1: p(i) position, w(i) half width in metres, a(i) brightness. */
  set(p: (i: number, out: T.Vector3) => void, w: (i: number) => number, a: (i: number) => number, intensity: number) {
    if (intensity <= 0.002) {
      this.mesh.visible = false;
      return;
    }
    const v = new T.Vector3(),
      prev = new T.Vector3();
    const pts: T.Vector3[] = [];
    for (let i = 0; i < this.n; i++) {
      p(i, v);
      pts.push(v.clone());
    }
    for (let i = 0; i < this.n; i++) {
      const q = pts[i];
      const tn = prev.subVectors(pts[Math.min(this.n - 1, i + 1)], pts[Math.max(0, i - 1)]);
      for (let k = 0; k < 2; k++) {
        const j = (2 * i + k) * 3;
        this.pos[j] = q.x;
        this.pos[j + 1] = q.y;
        this.pos[j + 2] = q.z;
        this.tan[j] = tn.x;
        this.tan[j + 1] = tn.y;
        this.tan[j + 2] = tn.z;
        this.wid[2 * i + k] = w(i);
        this.alp[2 * i + k] = a(i);
      }
    }
    const g = this.mesh.geometry;
    for (const name of ["position", "tangentDir", "w", "a"]) g.getAttribute(name).needsUpdate = true;
    this.mat.uniforms.uI.value = intensity;
    this.mesh.visible = true;
  }
}

/** A circular arc: centre c, unit axes e1 (angle 0) and e2 (angle 90°), radius r. */
export function arcPoint(c: T.Vector3, e1: T.Vector3, e2: T.Vector3, r: number, ang: number, out: T.Vector3) {
  return out
    .copy(c)
    .addScaledVector(e1, Math.cos(ang) * r)
    .addScaledVector(e2, Math.sin(ang) * r);
}

/** A slash crescent along an arc: the head sweeps a0 -> a1 over [f0, f1], the tail follows `lag` frames behind and
 *  catches up by `gone`. Width w (half, metres) swells in the middle of the visible part. */
export function crescent(
  rib: Ribbon,
  f: number,
  o: { c: T.Vector3; e1: T.Vector3; e2: T.Vector3; r: number; a0: number; a1: number; f0: number; f1: number; lag: number; gone: number; w: number; i: number; taper?: number },
) {
  const head = clamp01((f - o.f0) / (o.f1 - o.f0));
  const tail = clamp01((f - o.f0 - o.lag) / (o.gone - o.f0 - o.lag));
  const i = o.i * (f < o.f0 ? 0 : 1) * (1 - smooth(o.gone - 2, o.gone, f));
  if (head - tail < 0.005) return rib.set(() => {}, () => 0, () => 0, 0);
  const ease = (x: number) => 1 - Math.pow(1 - x, 2.2);
  const h = ease(head),
    t = ease(tail);
  const n = rib.n;
  const taper = o.taper ?? 0.7;
  rib.set(
    (k, out) => arcPoint(o.c, o.e1, o.e2, o.r, o.a0 + (o.a1 - o.a0) * (t + ((h - t) * k) / (n - 1)), out),
    (k) => o.w * Math.pow(Math.sin((Math.PI * (k + 0.5)) / n), taper) * (0.35 + 0.65 * (k / (n - 1))),
    (k) => 0.25 + 0.75 * Math.pow(k / (n - 1), 0.8),
    i,
  );
}

// ---- billboards: soft glow, ray burst, sphere shell
const BB_V = /* glsl */ `
uniform float uSize; varying vec2 vUv;
void main(){
  vUv = uv * 2.0 - 1.0;
  vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  gl_Position = projectionMatrix * (c + vec4(position.xy * uSize, 0.0, 0.0));
}`;
const BB_F = /* glsl */ `
uniform vec3 uColor; uniform float uI; uniform float uRays; uniform float uSharp; uniform float uRing; uniform float uSeed;
varying vec2 vUv;
float h(float n){ return fract(sin(n) * 43758.5453); }
void main(){
  float r = length(vUv);
  if (r > 1.0) discard;
  float soft = exp(-r * r * 4.0) ;
  float a = atan(vUv.y, vUv.x);
  float rays = 0.0;
  if (uRays > 0.0) {
    float k = a / 6.2831853 * uRays + 0.5;
    float id = floor(k);
    float len = 0.35 + 0.65 * h(id + uSeed);
    float d = abs(fract(k) - 0.5) * 2.0;
    rays = pow(1.0 - d, uSharp) * smoothstep(len, len * 0.2, r);
  }
  float ring = uRing > 0.0 ? exp(-pow((r - uRing) * 14.0, 2.0)) : 0.0;
  float core = exp(-r * r * 40.0);
  float body = uRays > 0.0 ? soft * 0.35 : soft * 0.8;
  vec3 c = uColor * (body + rays * 1.8 + ring * 1.2 + core * 3.0) * uI * smoothstep(1.0, 0.8, r);
  gl_FragColor = vec4(c, 1.0);
}`;
// Each glow's rays get their own fixed seed, in the order they are made, so a frame looks the same on every load.
let seeds = 1;
export function billboard(color = ICE, rays = 0, sharp = 8) {
  const m = new T.ShaderMaterial({
    vertexShader: BB_V,
    fragmentShader: BB_F,
    uniforms: {
      uSize: { value: 1 },
      uColor: { value: color.clone() },
      uI: { value: 0 },
      uRays: { value: rays },
      uSharp: { value: sharp },
      uRing: { value: 0 },
      uSeed: { value: (seeds++ * 2.39) % 10 },
    },
    ...add,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), m);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    set(at: T.Vector3, radius: number, i: number, ring = 0) {
      mesh.visible = i > 0.002;
      if (!mesh.visible) return;
      mesh.position.copy(at);
      m.uniforms.uSize.value = radius;
      m.uniforms.uI.value = i;
      m.uniforms.uRing.value = ring;
    },
  };
}

// ---- point sprites
const PT_V = /* glsl */ `
attribute float size; attribute float a; attribute vec3 tint; varying float vA; varying vec3 vTint;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * 520.0 / max(0.5, -mv.z);
  vA = a; vTint = tint;
  gl_Position = projectionMatrix * mv;
}`;
const PT_F = /* glsl */ `
varying float vA; varying vec3 vTint;
void main(){
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r = dot(d, d);
  if (r > 1.0) discard;
  float c = exp(-r * 6.0) + exp(-r * 40.0) * 1.5;
  gl_FragColor = vec4(vTint * c * vA, 1.0);
}`;
export class Sparks {
  readonly points: T.Points;
  readonly pos: Float32Array;
  readonly size: Float32Array;
  readonly a: Float32Array;
  readonly tint: Float32Array;
  constructor(readonly n: number) {
    const g = new T.BufferGeometry();
    this.pos = new Float32Array(n * 3);
    this.size = new Float32Array(n);
    this.a = new Float32Array(n);
    this.tint = new Float32Array(n * 3);
    g.setAttribute("position", new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute("size", new T.BufferAttribute(this.size, 1).setUsage(T.DynamicDrawUsage));
    g.setAttribute("a", new T.BufferAttribute(this.a, 1).setUsage(T.DynamicDrawUsage));
    g.setAttribute("tint", new T.BufferAttribute(this.tint, 3).setUsage(T.DynamicDrawUsage));
    this.points = new T.Points(g, new T.ShaderMaterial({ vertexShader: PT_V, fragmentShader: PT_F, ...add }));
    this.points.frustumCulled = false;
    this.points.visible = false;
  }
  /** Writes one point; call done() with how many were written. */
  put(i: number, p: T.Vector3, size: number, a: number, c: T.Color) {
    this.pos[3 * i] = p.x;
    this.pos[3 * i + 1] = p.y;
    this.pos[3 * i + 2] = p.z;
    this.size[i] = size;
    this.a[i] = a;
    this.tint[3 * i] = c.r;
    this.tint[3 * i + 1] = c.g;
    this.tint[3 * i + 2] = c.b;
  }
  done(count: number) {
    const g = this.points.geometry;
    g.setDrawRange(0, count);
    for (const name of ["position", "size", "a", "tint"]) g.getAttribute(name).needsUpdate = true;
    this.points.visible = count > 0;
  }
}

// ---- instanced crystal shards (ice aura, starburst spikes, crumbling fragments)
export function shards(n: number, color = ICE) {
  const geo = new T.OctahedronGeometry(1, 0);
  geo.scale(0.25, 1, 0.25);
  const mat = new T.MeshBasicMaterial({ color: 0xffffff, ...add });
  const mesh = new T.InstancedMesh(geo, mat, n);
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    s = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    c = new T.Color();
  return {
    mesh,
    /** Shard i along direction dir (unit), length len, width wid, brightness b. */
    put(i: number, at: T.Vector3, dir: T.Vector3, len: number, wid: number, b: number, tint = color) {
      q.setFromUnitVectors(up, dir);
      s.set(wid, len, wid);
      m.compose(at, q, s);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.copy(tint).multiplyScalar(b));
    },
    done(count: number) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.visible = count > 0;
    },
  };
}

// ---- ground decals (a flat plane at y = lift)
const GD_V = /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** Fog streaks fanning out from the centre, longer along the plane's x. */
const FOG_F = /* glsl */ `
uniform vec3 uColor; uniform float uI; uniform float uR; uniform float uT; varying vec2 vP;
float h(float n){ return fract(sin(n) * 43758.5453); }
void main(){
  vec2 p = vP / uR;
  float r = length(p * vec2(0.55, 1.6));
  float a = atan(p.y, p.x);
  float s = 0.0;
  for (int k = 0; k < 3; k++) { float fk = float(k); s += 0.33 * (0.5 + 0.5 * sin(a * (17.0 + fk * 23.0) + fk * 1.7 + uT * (0.4 + fk * 0.2))); }
  float body = smoothstep(1.0, 0.0, r) * (0.35 + 0.65 * s);
  float core = exp(-r * r * 18.0);
  gl_FragColor = vec4(uColor * (body * 0.55 + core * 0.8) * uI, 1.0);
}`;
/** A thin line along x through the centre. */
const LINE_F = /* glsl */ `
uniform vec3 uColor; uniform float uI; uniform float uR; uniform float uW; varying vec2 vP;
void main(){
  float u = abs(vP.x) / uR;
  float v = abs(vP.y) / uW;
  float c = exp(-v * v * 3.0) * 2.4 + exp(-v * v * 0.08) * 0.25;
  gl_FragColor = vec4(uColor * c * smoothstep(1.0, 0.55, u) * uI, 1.0);
}`;
/** Up to 16 segments drawn as grooves: dark (normal blend) for scars, light (additive) for fresh slashes. */
const SEG_F = /* glsl */ `
uniform vec3 uColor; uniform float uI; uniform vec4 uSeg[16]; uniform float uOn[16]; uniform float uW; uniform float uDark; varying vec2 vP;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
void main(){
  float v = 0.0;
  for (int k = 0; k < 16; k++) {
    if (uOn[k] <= 0.0) continue;
    vec2 a = uSeg[k].xy, b = uSeg[k].zw;
    vec2 m = mix(a, b, 0.5);
    vec2 e = mix(m, b, uOn[k]); vec2 s0 = mix(m, a, uOn[k]);
    float d = seg(vP, s0, e);
    float along = clamp(1.0 - length(vP - m) / max(0.001, length(b - a) * 0.5), 0.0, 1.0);
    v = max(v, exp(-pow(d / uW, 2.0)) * (0.3 + 0.7 * along));
  }
  if (uDark > 0.5) gl_FragColor = vec4(uColor, v * uI);
  else gl_FragColor = vec4(uColor * v * uI * 2.2, 1.0);
}`;
export function groundDecal(kind: "fog" | "line" | "segs", size: number, color: T.Color, dark = false) {
  const frag = kind === "fog" ? FOG_F : kind === "line" ? LINE_F : SEG_F;
  const uniforms: Record<string, T.IUniform> = {
    uColor: { value: color.clone() },
    uI: { value: 0 },
    uR: { value: size / 2 },
    uW: { value: 0.03 },
    uT: { value: 0 },
    uDark: { value: dark ? 1 : 0 },
    uSeg: { value: Array.from({ length: 16 }, () => new T.Vector4()) },
    uOn: { value: new Array(16).fill(0) },
  };
  const mat = new T.ShaderMaterial({
    vertexShader: GD_V,
    fragmentShader: frag,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: dark ? T.NormalBlending : T.AdditiveBlending,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  return { mesh, u: uniforms };
}

// ---- full-screen layer (white flash, implosion darkening)
const SC_V = /* glsl */ `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const SC_F = /* glsl */ `uniform vec3 uColor; uniform float uA; void main(){ gl_FragColor = vec4(uColor, uA); }`;
export function screenLayer(color: T.Color, additive: boolean) {
  const mat = new T.ShaderMaterial({
    vertexShader: SC_V,
    fragmentShader: SC_F,
    uniforms: { uColor: { value: color.clone() }, uA: { value: 0 } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
    toneMapped: false,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 999;
  mesh.visible = false;
  return {
    mesh,
    set(a: number) {
      mesh.visible = a > 0.002;
      mat.uniforms.uA.value = a;
    },
  };
}

// ---- frost shell over a body part (fresnel rim plus sparkle when it turns to crystal)
const SH_V = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying vec3 vO;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vO = position;
  gl_Position = projectionMatrix * mv;
}`;
const SH_F = /* glsl */ `
uniform float uFrost; uniform float uCrystal; uniform float uT;
varying vec3 vN; varying vec3 vV; varying vec3 vO;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main(){
  float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
  vec3 ice = vec3(0.45, 0.72, 1.0);
  vec3 c = ice * (0.18 + fr * 1.7) * uFrost;
  vec3 cell = floor(vO * 22.0);
  float sp = step(0.93, h(cell + floor(uT * 0.25)));
  c += vec3(0.8, 0.92, 1.0) * sp * uCrystal * 2.5 + ice * uCrystal * (0.35 + fr * 0.9);
  gl_FragColor = vec4(c, 1.0);
}`;
export function shellMaterial() {
  return new T.ShaderMaterial({
    vertexShader: SH_V,
    fragmentShader: SH_F,
    uniforms: { uFrost: { value: 0 }, uCrystal: { value: 0 }, uT: { value: 0 } },
    ...add,
  });
}
