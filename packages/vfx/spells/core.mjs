import * as T from 'three'
export { T }
export const PI = Math.PI,
  TAU = PI * 2,
  cos = Math.cos,
  sin = Math.sin,
  pow = Math.pow,
  V = (...x) => new T.Vector3(...x),
  C = (...x) => new T.Color(...x)
export const clamp = (x) => Math.max(0, Math.min(1, x)),
  mix = (a, b, t) => a + (b - a) * t,
  s = (a, b, x) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  }
export const gate = (a, b, c, d, f) => s(a, b, f) * s(d, c, f),
  bell = (x, w) => Math.exp((-x * x) / (w * w)),
  kick = (x, r) => (x < 0 ? 0 : Math.exp(-x * r))
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let x = seed
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
// The effects share one deterministic noise field, including when placed twice in a scene.
let noiseTex,
  users = 0
export function noise() {
  if (noiseTex) return noiseTex
  const n = 512,
    data = new Uint8Array(n * n * 4),
    rand = rng(30217),
    acc = new Float32Array(n * n)
  for (let l = 0; l < 6; l++) {
    const w = 8 << l,
      grid = Float32Array.from({ length: w * w }, rand)
    for (let j = 0; j < n; j++) {
      const v = (j * w) / n,
        y = v | 0,
        y1 = (y + 1) % w,
        fy = s(0, 1, v - y)
      for (let i = 0; i < n; i++) {
        const u = (i * w) / n,
          x = u | 0,
          x1 = (x + 1) % w,
          fx = s(0, 1, u - x),
          k = n * j + i
        const z = mix(mix(grid[y * w + x], grid[y * w + x1], fx), mix(grid[y1 * w + x], grid[y1 * w + x1], fx), fy)
        acc[k] += (z - 0.5) * pow(0.57, l)
        if (l === 0) data[4 * k + 1] = z * 255
        if (l === 3) data[4 * k + 2] = z * 255
        if (l === 5) {
          data[k * 4] = clamp(0.5 + acc[k] * 0.84) * 255
          data[k * 4 + 3] = rand() * 255
        }
      }
    }
  }
  noiseTex = new T.DataTexture(data, n, n, T.RGBAFormat)
  noiseTex.wrapS = noiseTex.wrapT = T.RepeatWrapping
  noiseTex.magFilter = T.LinearFilter
  noiseTex.minFilter = T.LinearMipmapLinearFilter
  noiseTex.generateMipmaps = true
  noiseTex.needsUpdate = true
  return noiseTex
}
export const gl = `
uniform sampler2D tex;
uniform float time,frame,strength,opacity,detail;
uniform vec4 aux, tint;
varying vec2 U;
varying vec3 P,W,N;
const float PI=3.14159265359,TAU=6.28318530718;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float band(float x,float r){return exp(-abs(x)/r);}
float gauss(float x,float r){return exp(-sq(x/r));}
vec2 rot(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
float fb(vec2 p){return texture2D(tex,p).r;}
float fogN(vec2 p){return texture2D(tex,p).g;}
float grain(vec2 p){return texture2D(tex,p).b;}
float hash21(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float ridges(vec2 uv){return 1.-abs(fb(uv)*2.-1.);}
float fb3(vec3 p){return .54*fb(p.xz+p.y*.26)+.46*fb(p.xy*.82-p.z*.15);}
vec2 warp(vec2 uv){return vec2(fb(uv),fb(uv+vec2(.32,.47)))-.5;}
#ifndef VERTEX_FX
vec3 faceN(){vec3 n=normalize(cross(dFdx(W),dFdy(W)));return n;}
#endif
vec3 viewD(){return normalize(cameraPosition-W);}
float edgeLight(vec3 n){return pow(max(0.,1.-abs(dot(n,viewD()))),2.4);}
`
export function value(x) {
  return { value: x }
}
export function material(
  frag,
  {
    vert = '',
    header = '',
    mode = 'add',
    side = T.DoubleSide,
    depthWrite = mode === 'solid',
    depthTest = true,
    uniforms = {},
    flat = false,
  } = {},
) {
  const m = new T.ShaderMaterial({
    precision: 'highp',
    uniforms: {
      tex: value(noise()),
      time: value(0),
      frame: value(0),
      strength: value(1),
      opacity: value(1),
      detail: value(1),
      aux: value(new T.Vector4()),
      tint: value(new T.Vector4(1, 1, 1, 1)),
      ...uniforms,
    },
    vertexShader:
      '#define VERTEX_FX\n' +
      gl +
      header +
      `
  void main(){
   vec3 p=position;U=uv;vec3 nor=normal;
   ${vert}
   #ifdef USE_INSTANCING
    p=(instanceMatrix*vec4(p,1.)).xyz;nor=mat3(instanceMatrix)*nor;
   #endif
   P=p;vec4 wp=modelMatrix*vec4(p,1.);W=wp.xyz;N=mat3(modelMatrix)*nor;
   gl_Position=projectionMatrix*viewMatrix*wp;
  }`,
    fragmentShader:
      gl +
      header +
      `
  void main(){
    vec3 rgb=vec3(0.);float alpha=1.;
    ${frag}
    if(alpha*opacity<.0002)discard;
    gl_FragColor=vec4(max(vec3(0.),rgb)*strength,clamp(alpha*opacity,0.,1.));
  }`,
    transparent: mode !== 'solid',
    blending: mode === 'add' ? T.AdditiveBlending : mode === 'solid' ? T.NoBlending : T.NormalBlending,
    side,
    depthWrite,
    depthTest,
    toneMapped: false,
  })
  m.forceSinglePass = true
  return m
}
export function mesh(parent, geometry, mat, order = 0, name = '') {
  const o = new T.Mesh(geometry, mat)
  o.renderOrder = order
  o.name = name
  o.frustumCulled = false
  parent.add(o)
  return o
}
export function plane(size = 2, u = 1, v = 1) {
  return new T.PlaneGeometry(size, size, u, v)
}
export function grid(n = 64, m = 16) {
  return new T.PlaneGeometry(1, 1, n, m)
}
export function group(parent) {
  const o = new T.Group()
  parent.add(o)
  return o
}
export function on(o, a) {
  o.visible = a > 0.0001
  o.material.uniforms.opacity.value = Math.max(0, a)
  return o
}
export function at(o, x, y, z, k = 1) {
  o.position.set(x, y, z)
  o.scale.setScalar(k)
  return o
}
export function fxUniform(o) {
  return o.material.uniforms
}
export function disc(parent, r, frag, opts = {}, z = 0, order = 0) {
  const d = mesh(
    parent,
    plane(2 * r),
    material('vec2 q=U*2.-1.;float r=length(q);float a=atan(q.y,q.x);if(r>1.)discard;' + frag, opts),
    order,
    'surface',
  )
  d.rotation.x = -PI / 2
  d.position.y = 0.019 + z
  return d
}
export function dispose(root) {
  const g = new Set(),
    m = new Set()
  root.traverse((o) => {
    if (o.geometry) g.add(o.geometry)
    if (o.material) m.add(o.material)
    if (o.isInstancedMesh) o.dispose()
  })
  for (const x of g) x.dispose()
  for (const x of m) x.dispose()
  root.clear()
  root.removeFromParent()
}
// Absolute-frame clock. No scene, light or postprocessing singleton is required by a cast.
export function cast(spec) {
  users++
  const root = new T.Group(),
    core = group(root),
    extra = group(root),
    mats = [],
    tasks = []
  root.name = spec.id
  core.name = 'primary'
  extra.name = 'secondary'
  // Add the three pools of light in local space. Adding scene lights here would recompile the character's materials.
  const lights = Array.from({ length: 3 }, () => new T.Vector4(0, 0, 0, 1)),
    hues = lights.map(() => C(0))
  const spill = disc(
    extra,
    10,
    `
   vec3 atGround=vec3(q.x*10.,0.,-q.y*10.);
   for(int i=0;i<3;i++){
     vec3 d=lights[i].xyz-atGround;
     float fall=sq(max(0.,1.-length(d)/lights[i].w));
     rgb+=hues[i]*fall*(.22+.78*max(0.,d.y/max(.001,length(d))));
   }
   rgb*=.054;
 `,
    { header: 'uniform vec4 lights[3]; uniform vec3 hues[3];', uniforms: { lights: value(lights), hues: value(hues) } },
    -0.012,
    -2,
  )
  spill.name = 'ground light'
  function light(i, x, y, z, r, g, b, range) {
    lights[i].set(x, y, z, range)
    hues[i].setRGB(r, g, b)
  }
  function tick(f) {
    tasks.push(f)
  }
  function finish() {
    const seen = new Set()
    root.traverse((o) => {
      const m = o.material
      if (!m || seen.has(m)) return
      seen.add(m)
      if (m.uniforms?.frame) mats.push(m.uniforms)
    })
    let disposed = false
    const api = {
      root,
      core,
      extra,
      seek(frame, args = {}) {
        const f = Math.max(0, Math.min(spec.frames - 1, frame)),
          oc = args.outcome || 'hit'
        const cut = oc === 'cancel' ? (args.cancelAt ?? 0) : (args.targetLostAt ?? Infinity)
        const life = cut === Infinity ? 1 : 1 - s(cut, cut + 7, f)
        const muted = oc === 'miss' || oc === 'block'
        const dim = args.reduced ? 0.64 : 1
        for (const c of hues) c.setScalar(0)
        for (const u of mats) {
          u.frame.value = f
          u.time.value = f / 60
          u.strength.value = life * dim
          u.detail.value = args.reduced ? 0.5 : 1
        }
        for (const job of tasks) job(f, f / 60, args, muted)
        extra.visible = !args.core
        root.visible = life > 0 && frame >= 0 && frame < spec.frames && !args.off
      },
      dispose() {
        if (disposed) return
        disposed = true
        dispose(root)
        if (--users === 0) {
          noiseTex?.dispose()
          noiseTex = undefined
        }
      },
    }
    api.seek(0)
    return api
  }
  return { root, extra, core, tick, light, finish, rand: rng(41) }
}
