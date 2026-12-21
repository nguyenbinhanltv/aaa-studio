// Building blocks for HIYUKI's katana skill effects (projects/studio-demo/content/characters/hiyuki-katana). Everything here is drawn as a function of
// the clip frame, so a seek shows the same picture as playback: no simulation state, seeded randoms only.
// Additive colours run above 1 so the host's bloom (threshold 1.77) catches the cores and leaves the bodies soft.
import * as T from "three";

export const H = 1.62; // HIYUKI's height: the layer table (work/vfx-ref/hiyuki/ue-katana-iai/layers.md) is in H
export const ICE = new T.Color(0x82deff);
export const GLOW = new T.Color(0xa69ae8);
export const WHITE = new T.Color(0xf5fcff);
export const GOLD = new T.Color(0xffd793);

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

// Continuous value noise in ribbon or floor coordinates, sampled entirely on the clip clock.
const ICE_NOISE = /* glsl */ `
float hashIce(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noiseIce(vec2 p) {
  vec2 g=floor(p), t=fract(p);
  t=t*t*(3.-2.*t);
  return mix(mix(hashIce(g),hashIce(g+vec2(1,0)),t.x),
             mix(hashIce(g+vec2(0,1)),hashIce(g+1.),t.x),t.y);
}
float mist(vec2 p) {
  float warp=noiseIce(p*.63);
  p+=vec2(1.3,-1.7)*warp;
  return .55*noiseIce(p)+.3*noiseIce(p*2.7)+.15*noiseIce(p*7.);
}`;

// ---- camera-facing ribbon through a list of points
const RIBBON_V = /* glsl */ `
attribute float along; varying float vU; uniform float uFlow;
attribute vec3 tangentDir; attribute float side; attribute float w; attribute float a;
varying float vSide; varying float vA;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 t = normalize((modelViewMatrix * vec4(tangentDir, 0.0)).xyz + 1e-5);
  vec3 o = normalize(cross(t, normalize(mv.xyz)));
  mv.xyz += o * side * w * (1.0 + 2.6 * uFlow);
  vU = along;
  vSide = side; vA = a;
  gl_Position = projectionMatrix * mv;
}`;
const RIBBON_F = /* glsl */ `
${ICE_NOISE}
uniform float uFlow; uniform float uFrame; uniform float uCut; varying float vU;
uniform vec3 uCore; uniform vec3 uGlow; uniform float uI;
varying float vSide; varying float vA;
void main(){
  float v = abs(vSide);
  vec3 c;
  if (uFlow > 1.5) {
    // A sharp moving blade with a soft blue penumbra and a warm hairline at its tip.
    float aa = min(.22, fwidth(vSide)*.42);
    float core = 1.-smoothstep(.034,.128+aa,v);
    float glint = smoothstep(.67,.96,vU);
    vec3 edge = mix(uCore,vec3(1.,.089,.263),glint*glint);
    float hairline=exp(-abs(vSide-.28+.08*sin(vU*6.28))*52.);
    c = edge * core * 3.35 + uGlow * exp(-v*v*12.) * .52 + uCore*hairline;
  } else if (uFlow > 0.) {
    vec2 uv = vec2(vU * 13. - uFrame * .23, vSide * 3. + uFrame * .052);
    float n = mist(uv);
    float dust = smoothstep(.22,.76,n) * (1.-smoothstep(.08,1.,v));
    float edge = abs(vSide + (n-.5)*.075);
    float core = 1.-smoothstep(.01,.135,edge);
    c = vec3(.08,.35,1.) * (dust*.86 + .37*exp(-v*v*10.)) + uCore * core * (1.2+2.1*n);
    c += vec3(.57,.82,1.)*smoothstep(.77,.95,noiseIce(uv*9.))*dust*.85;
  } else if (uCut > 0.) {
    float aa = min(.6, fwidth(vSide)*.4);
    float edge = 1.-smoothstep(.12,.29+aa,v);
    c = uCore * edge * 2.5 +
        vec3(.02,.18,2.15)*exp(-22.*pow(abs(vSide+.24),2.)) +
        vec3(.19,.055,.18)*exp(-35.*pow(abs(vSide-.28),2.));
    c *= smoothstep(0.,.12,min(vU,1.-vU));
  } else {
    c = uGlow * pow(max(0.,1.-v),2.2)*.9 + uCore*(1.-smoothstep(0.,.42,v))*2.6;
  }
  gl_FragColor = vec4(c * uI * vA, 1.);
}`;

export class Ribbon {
  readonly mesh: T.Mesh;
  private pts: T.Vector3[];
  private tangent = new T.Vector3();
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
    this.pts = Array.from({ length: n }, () => new T.Vector3());
    g.setAttribute("along", new T.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => (i >> 1) / (n - 1)), 1));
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
      uniforms: { uFlow: { value: 0 }, uFrame: { value: 0 }, uCut: { value: 0 }, uCore: { value: core.clone() }, uGlow: { value: glow.clone() }, uI: { value: 1 } },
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
    const pts = this.pts, prev = this.tangent;
    for (let i = 0; i < this.n; i++) p(i, pts[i]);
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
${ICE_NOISE}
uniform float uFrame;
uniform vec3 uColor; uniform float uI; uniform float uRays; uniform float uSharp; uniform float uRing; uniform float uSeed;
varying vec2 vUv;
float h(float n){ return fract(sin(n) * 43758.5453); }
void main(){
  float r = length(vUv);
  if (r > 1.0) discard;
  vec2 dir = vUv / max(.001, r);
  float haze = mist(dir * 5.2 + vUv * 1.8 - uFrame*.035);
  float fade = 1.-smoothstep(.62,1.,r);
  vec3 c;
  if (uRing > 0.) {
    // Hollow, broken shell. The silhouette and weapon stay visible at its centre.
    float band = exp(-pow(abs(r-uRing-.1*(haze-.5))*5.,2.));
    float veil = mist(dir*11. + vUv*2. + uFrame*.065);
    float wisps = smoothstep(.32,.78,haze) * (.1+veil*veil*2.);
    c = band * wisps * mix(vec3(.04,.10,.74),vec3(.36,.64,1.),veil);
  } else {
    float halo = exp(-r*r*4.) * fade;
    float rays = 0.;
    if (uRays > 0.) {
      float k = atan(vUv.y,vUv.x) / 6.2831853 * uRays;
      float id = floor(k);
      float len = .15 + .51 * h(id + uSeed);
      float d = abs(fract(k) - .15 - .7*h(id+22.));
      rays = (1.-smoothstep(0.,.15,d)) * (1.-smoothstep(.12,len,r));
    }
    float soft = halo * (.065 + 1.55 * pow(haze,3.));
    float body = uRays > 0. ? soft*1.7 : halo*.36 + soft*.33;
    c = uColor * (body + rays*1.6 + 2.9*exp(-r*r*uSharp*5.));
  }
  gl_FragColor = vec4(c * uI * fade, 1.);
}`;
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
      uSeed: { value: (rays * 2.39) % 10 },
      uFrame: { value: 0 },
    },
    ...add,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), m);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    set(at: T.Vector3, radius: number, i: number, ring = 0, frame = 0) {
      mesh.visible = i > 0.002;
      if (!mesh.visible) return;
      mesh.position.copy(at);
      m.uniforms.uSize.value = radius;
      m.uniforms.uI.value = i;
      m.uniforms.uRing.value = ring;
      m.uniforms.uFrame.value = frame;
    },
  };
}

// ---- point sprites
const PT_V = /* glsl */ `
attribute float size; attribute float a; attribute vec3 tint; varying float vA; varying vec3 vTint;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(1.6, size * 950.0 / max(0.5, -mv.z));
  vA = a; vTint = tint;
  gl_Position = projectionMatrix * mv;
}`;
const PT_F = /* glsl */ `
varying float vA; varying vec3 vTint;
void main(){
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r = dot(d, d);
  if (r > 1.0) discard;
  float flare = exp(-min(abs(d.x),abs(d.y))*28.) * (1.-r);
  float c = exp(-r * 6.0) + exp(-r * 32.0) * 1.7 + .68*flare;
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
${ICE_NOISE}
uniform vec3 uColor; uniform float uI; uniform float uR; uniform float uT; varying vec2 vP;
float h(float n){ return fract(sin(n) * 43758.5453); }
void main(){
  vec2 p = vP / uR;
  float r = length(p);
  float n = mist(p*5. - uT*.55);
  float wisps = mist(p*vec2(10.,19.)+vec2(1.6,-.4)*uT+2.*n);
  vec2 radial = p/max(.01,r);
  float jets = mist(radial*6.+p*1.8-uT*.93);
  float body = (1.-smoothstep(.12,1.,r)) * (.1 + 1.2*wisps*n + .65*jets*jets);
  float core = exp(-r*r*10.) * (.14+.7*wisps);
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
    float width = uW * (.5+.5*along) + .28*fwidth(d);
    v = max(v, exp(-pow(d / width, 2.0)) * (.48 + .52 * along));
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
  vec3 c = ice * (0.04 + fr * 1.24) * uFrost;
  vec3 cell = floor(vO * 22.0);
  float sp = step(0.975, h(cell + floor(uT * 0.25)));
  c += vec3(0.8, 0.92, 1.0) * sp * uCrystal * 3.6 + ice * uCrystal * (0.035 + fr * 0.56);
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
