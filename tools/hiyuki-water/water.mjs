import * as T from 'three'
import { victims } from './stage.mjs'
const V = (...a) => new T.Vector3(...a),
  sat = (x) => Math.max(0, Math.min(1, x)),
  tau = Math.PI * 2
// Tileable scalar fields for breakup, wind streaks and whitecaps.
function fields(random) {
  const n = 256,
    data = new Uint8Array(n * n * 4)
  for (let c = 0; c < 4; c++) {
    const grid = Float32Array.from({ length: n * n }, random)
    const get = (x, y) => grid[(x & 255) + 256 * (y & 255)]
    for (let i = 0; i < n * n; i++) {
      let sum = 0
      for (let k = 0; k < 5; k++) {
        const r = 16 >> k,
          x = (i % 256) / r,
          y = (i >> 8) / r,
          a = x | 0,
          b = y | 0,
          m = 256 / r - 1
        let u = x - a,
          v = y - b
        u = u * u * (3 - 2 * u)
        v = v * v * (3 - 2 * v)
        const s = (1 - u) * get(a, b) + u * get((a + 1) & m, b)
        const t = (1 - u) * get(a, (b + 1) & m) + u * get((a + 1) & m, (b + 1) & m)
        sum += ((1 - v) * s + v * t - 0.5) * 0.51 ** k
      }
      data[4 * i + c] = 255 * sat(0.5 + 0.65 * sum)
    }
  }
  const map = new T.DataTexture(data, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
const basic = `varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const sheet = `
uniform float time,gain,front,tail,seed,thin;
uniform sampler2D noiseMap;
varying vec2 st;
void main(){
 float u=st.x,y=st.y;
 vec2 p=vec2(u*1.75-time*.006+seed,y*.31);
 vec4 curl=texture2D(noiseMap,p*vec2(.54,.7)+time*.0017)-.5;
 vec4 w=texture2D(noiseMap,p*vec2(.86,1.29)+curl.rg*.13);
 vec4 striae=texture2D(noiseMap,vec2(u*.89-time*.009,y*.84)+curl.ab*.23+w.gr*.096);
 vec4 spray=texture2D(noiseMap,p*3.8+w.ba*.27+time*.001);
 float a=u-tail,b=front-u;
 float extent=smoothstep(-.015,.15,a)*smoothstep(-.013,.086,b)*smoothstep(0.,.06,u)*(1.-smoothstep(.91,1.,u));
 float edge=(abs(y-.50)*2.+(curl.g*.21+striae.g*.26+spray.r*.22-.23));
 float cover=smoothstep(0.,.125,extent*.88-edge);
 float vein=abs(w.g*.52+striae.b*.48-.48);
 float rib=pow(1.-min(1.,vein*4.8),5.);
 float foam=smoothstep(.52,.83,edge*.68+w.b*.72+spray.a*.31+rib*.24-.29);
 float fissure=abs(striae.g-.56);
 float glass=pow(max(0.,1.-fissure*5.),4.);
 float reflection=.5+.5*sin(u*16.+seed+curl.g*5.);
 vec3 deep=mix(vec3(.05,.115,.145),vec3(.18,.41,.46),reflection);
 vec3 color=deep+vec3(.64,.86,.89)*(.29*glass+.31*rib+.21*striae.r);
 color+=vec3(.76,.96,1.)*(foam*(.54+spray.g*.56)+pow(glass,4.)*.58);
 float contour=smoothstep(.57,.95,edge);
 color+=vec3(.58,.74,.81)*contour;
 float alpha=cover*(.29+foam*.79+glass*.32+rib*.23+thin*.25);
 float fleck=step(.79,spray.r+.16*w.b)*smoothstep(.84,.99,edge)*extent;
 gl_FragColor=vec4(color+fleck*.54,clamp(alpha+fleck,0.,1.)*gain);
}`
const pond = `
uniform sampler2D noiseMap;uniform float age,fade,radius;
varying vec2 st;
void main(){
 vec2 uv=st*2.-1.;
 vec4 n=texture2D(noiseMap,uv*.84+age*.00041);
 vec4 q=texture2D(noiseMap,uv*2.6+n.xy*.184-age*.0007);
 float r=length(uv)+.068*(n.b-.5)+.035*(q.g-.5);
 float d=radius-r;
 if(d<-.024)discard;
 float wave=sin(d*81.+age*.086+n.g*2.)*.5+.5;
 float normal=n.y*.64+q.x*.36+.13*wave;
 float glint=pow(max(0.,1.-abs(uv.x+.53+uv.y*.29+.45*(q.y-.5))),6.);
 float shine=pow(max(0.,normal),7.)+glint*(.13+2.8*pow(n.x,4.));
 float ring=exp(-abs(d)*43.)+.37*exp(-abs(d-.085)*56.);
 float crest=ring*smoothstep(.21,.7,q.r+n.r*.32);
 float k=exp(-age*.013);
 vec3 c=vec3(.047,.056,.071)+vec3(.14,.18,.2)*wave*k*.4+shine*vec3(.69,.79,.84)+crest*(.13+2.4*k);
 gl_FragColor=vec4(c,fade*(.56+.35*crest+.19*wave)*smoothstep(-.024,.023,d));
}`
function ribbon(count) {
  const g = new T.BufferGeometry(),
    idx = [],
    uv = []
  for (let i = 0; i <= count; i++) {
    for (let j = 0; j <= 6; j++) {
      uv.push(i / count, j / 6)
      const a = i * 7 + j
      if (i && j) idx.push(a - 8, a - 1, a, a - 8, a, a - 7)
    }
  }
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('position', new T.BufferAttribute(new Float32Array((uv.length / 2) * 3), 3))
  g.setIndex(idx)
  return g
}
export function create(trace) {
  const root = new T.Group()
  let state = 3783
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const map = fields(rand)
  function surface(g, shader, props) {
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        forceSinglePass: true,
        transparent: true,
        depthWrite: false,
        uniforms: Object.fromEntries(
          Object.entries({ ...props, noiseMap: map }).map(([k, value]) => [k, { value }]),
        ),
        vertexShader: basic,
        fragmentShader: shader,
      }),
    )
    m.frustumCulled = false
    root.add(m)
    return m
  }
  const ponds = [],
    waves = [],
    bubbles = [],
    sprays = []
  function puddle(start, x, z, size, expand, life, depth) {
    const mesh = surface(new T.PlaneGeometry(2 * size, 2 * size), pond, { age: 0, fade: 0, radius: 0 })
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, 0.013 + ponds.length * 0.0008, z)
    mesh.renderOrder = 1
    ponds.push({ mesh, start, expand, life, depth })
  }
  puddle(149, 0.07, 0.18, 0.73, 102, 221, 0.58)
  puddle(341, -0.21, -0.57, 2.51, 90, 260, 1)
  puddle(441, 0.59, 0.56, 0.86, 26, 84, 0.91)
  puddle(501, 0.48, 0.33, 0.72, 24, 70, 0.76)
  puddle(656, 2.04, 7.94, 3.24, 73, 337, 1)
  function wave(start, rise, stay, drain, width, points, strength = 1, thin = 0) {
    const spline = new T.CatmullRomCurve3(points.map((p) => V(...p)))
    const grid = ribbon(112)
    const mesh = surface(grid, sheet, { time: 0, gain: 0, front: 0, tail: 0, seed: rand() * 17, thin })
    mesh.renderOrder = 4
    const base = []
    let axis = V(0, 1, 0)
    for (let i = 0; i <= 112; i++) {
      const u = i / 112,
        p = spline.getPoint(u),
        d = spline.getTangent(u)
      const normal = d.clone().cross(V(0.035, 0.57, 0.82))
      if (normal.dot(axis) < 0) normal.negate()
      if (normal.length() > 0.13) axis = normal.normalize()
      base.push([p, axis.clone(), d.clone().cross(axis).normalize()])
    }
    waves.push({ mesh, base, start, rise, stay, drain, width, strength })
    for (let i = 0; i < Math.round(width * 510); i++) {
      const u = rand(),
        [p, side, bin] = base[Math.floor(u * 112)]
      const spread = rand() - 0.5
      drop(
        start + u * rise + rand() * stay,
        p
          .clone()
          .addScaledVector(side, spread * width)
          .addScaledVector(bin, (rand() - 0.5) * width * 0.32),
        V(rand() - 0.5, rand() * 0.81, rand() - 0.5).multiplyScalar(0.046),
        0.003 + rand() ** 3 * 0.02,
        11 + rand() * 25,
      )
    }
  }
  function drop(start, p, v, r, life) {
    bubbles.push({ start, p, v, r, life, glow: rand() })
  }
  function fountain(start, x, y, z, height, radius, count, duration) {
    for (let i = 0; i < count; i++) {
      const angle = rand() * tau,
        up = height * (0.35 + 0.75 * rand()),
        side = radius * (0.2 + rand()),
        life = duration * (0.48 + 0.5 * rand())
      const t = start + rand() * duration * 0.39
      const origin = V(x + Math.cos(angle) * radius * 0.12, y, z + Math.sin(angle) * radius * 0.12)
      const vel = V(Math.cos(angle) * side, 4 * up, Math.sin(angle) * side).multiplyScalar(1 / life)
      for (let j = 0; j < 14; j++)
        drop(
          t + rand() * 5,
          origin.clone(),
          vel
            .clone()
            .multiplyScalar(0.57 + 0.51 * rand())
            .add(V(rand() - 0.5, 0, rand() - 0.5).multiplyScalar(0.034)),
          0.004 + rand() ** 3 * 0.029,
          life,
        )
      sprays.push({
        t,
        angle,
        origin,
        up,
        side,
        life,
        w: radius * (0.039 + 0.144 * rand()),
        seed: rand() * 43,
      })
    }
  }
  wave(334, 10, 6, 25, 0.66, [
    [0.52, 0.64, -0.1],
    [0.08, 0.12, 0.2],
    [-0.96, 0.18, 0.28],
    [-1.67, 0.8, -0.12],
    [-1.78, 1.59, -0.33],
    [-1.26, 1.75, -0.5],
    [-0.62, 1.53, -0.47],
  ])
  wave(
    342,
    78,
    2,
    27,
    0.293,
    [
      [-0.45, 0.08, 0.13],
      [-1.07, 0.58, -0.04],
      [-1.21, 1.3, -0.57],
      [-0.8, 1.64, -1.03],
      [0.34, 1.49, -0.79],
      [0.96, 1.41, -0.22],
      [0.93, 1.55, 0.42],
      [0.57, 0.07, 0.61],
    ],
    1,
    1,
  )
  wave(
    414,
    29,
    3,
    12,
    0.23,
    [
      [0.85, 1.44, -0.19],
      [1.03, 1.68, 0.1],
      [0.92, 1.31, 0.44],
      [0.59, 0.05, 0.56],
    ],
    0.93,
    1,
  )
  wave(
    501,
    26,
    7,
    19,
    0.35,
    [
      [0.02, 0.08, 0],
      [0.57, 0.19, 0.28],
      [1.22, 0.57, 0.86],
      [1.09, 1.16, 1.69],
      [0.25, 1.44, 2.28],
      [-0.67, 1.04, 2.72],
      [-1.67, 0.83, 2.9],
    ],
    1,
    1,
  )
  wave(522, 12, 11, 16, 0.47, [
    [1.16, 1.37, 1.64],
    [0.68, 1.2, 2.49],
    [-0.58, 0.99, 2.92],
    [-1.62, 0.92, 2.88],
    [-2.16, 1.04, 3.24],
    [-2.23, 1.04, 3.64],
  ])
  wave(544, 12, 9, 22, 0.62, [
    [-1.87, 0.98, 2.98],
    [-2.46, 1.24, 3.29],
    [-2.39, 1.08, 4.03],
    [-1.77, 0.85, 4.57],
    [-0.42, 0.73, 4.97],
    [1.39, 0.94, 4.63],
    [2.24, 0.99, 4.08],
  ])
  wave(
    586,
    23,
    8,
    13,
    0.139,
    [
      [2.47, 2.29, 4.65],
      [2.94, 2.98, 4.92],
      [3.01, 4.32, 4.66],
      [2.63, 4.31, 4.45],
      [2.11, 3.8, 4.79],
    ],
    0.98,
    1,
  )
  wave(640, 9, 5, 20, 0.742, [
    [0.35, 3.55, 5.87],
    [1.36, 3.66, 5.75],
    [2.17, 3.15, 5.9],
    [2.49, 2.54, 6.35],
    [2.16, 1.74, 6.86],
    [1.41, 1.32, 7.41],
    [0.79, 1.4, 7.66],
  ])
  wave(648, 10, 7, 29, 0.817, [
    [1.04, 1.49, 7.57],
    [1.12, 2.07, 7.17],
    [2.17, 2.36, 7.26],
    [3.06, 1.96, 7.47],
    [3.38, 1.08, 7.87],
    [2.92, 0.28, 8.28],
    [2.02, 0.053, 8.36],
    [0.931, 0.57, 8.02],
  ])
  wave(
    653,
    12,
    6,
    24,
    0.47,
    [
      [2.48, 0.07, 8.26],
      [1.36, 0.46, 8.12],
      [0.84, 1.15, 7.74],
      [1.43, 2.13, 7.65],
      [2.54, 2.1, 7.54],
    ],
    0.99,
    1,
  )
  fountain(135, 0.01, 1.063, 0.37, 0.171, 0.28, 13, 21)
  fountain(309, 0.03, 1.98, -0.32, 0.19, 0.43, 9, 22)
  fountain(341, -0.52, 0.02, -0.04, 1.21, 1.09, 39, 41)
  fountain(440, 0.57, 0.02, 0.56, 0.49, 0.61, 18, 36)
  fountain(502, 0.43, 0.02, 0.28, 0.45, 0.61, 14, 27)
  fountain(655, 2.14, 0.04, 8.16, 1.16, 1.8, 38, 47)
  fountain(664, 2.16, 0.04, 8.14, 2.04, 1.35, 67, 55)
  fountain(674, 2.13, 0.04, 8.08, 1.51, 2.37, 32, 42)
  const jets = ribbon(16)
  // Pool the narrow sheets for splash crowns in one indexed buffer.
  const batch = new T.BufferGeometry(),
    uv = [],
    idx = [],
    stride = jets.attributes.position.count
  for (let k = 0; k < sprays.length; k++) {
    uv.push(...jets.attributes.uv.array)
    for (const i of jets.index.array) idx.push(k * stride + i)
  }
  batch.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  batch.setAttribute(
    'position',
    new T.BufferAttribute(new Float32Array(stride * sprays.length * 3), 3).setUsage(T.DynamicDrawUsage),
  )
  batch.setIndex(idx)
  const plume = surface(batch, sheet, { time: 0, gain: 1, front: 1.09, tail: -0.08, seed: 3, thin: 1 })
  plume.renderOrder = 5
  const trail = surface(ribbon(36), sheet, { time: 0, gain: 0, front: 1.09, tail: -0.02, seed: 9, thin: 1 })
  trail.renderOrder = 3
  const beads = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.89, depthWrite: false }),
    5200,
  )
  beads.frustumCulled = false
  beads.renderOrder = 6
  root.add(beads)
  const obj = new T.Object3D(),
    color = new T.Color(),
    Y = V(0, 1, 0)
  const flares = []
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 st;uniform vec2 size; void main(){st=uv;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);mv.xy+=position.xy*size;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 st;uniform float bright;void main(){vec2 p=st*2.-1.; float d=length(p);
 float z=exp(-d*6.)*.87+exp(-d*17.)*2.+exp(-length(vec2(p.x,p.y*43.))*4.)+exp(-length(vec2(p.x*7.,p.y))*7.);
 gl_FragColor=vec4(vec3(.21,.55,1.)*z*bright*(1.-smoothstep(.78,1.,d)),1.);}`,
    uniforms: { bright: { value: 0 }, size: { value: new T.Vector2(1, 1) } },
  })
  for (let j = 0; j < 4; j++) {
    const m = new T.Mesh(new T.PlaneGeometry(), mat.clone())
    m.frustumCulled = false
    m.renderOrder = 8
    root.add(m)
    flares.push(m)
  }
  const glow = new T.PointLight(0x72dfff, 0, 3.9)
  root.add(glow)
  for (let i = 0; i < 1100; i++) {
    const start = 105 + rand() * 184
    const [a, b] = trace[Math.floor(start)]
    const p = a.clone().lerp(b, 0.18 + (start - 105) / 230)
    drop(
      start,
      p,
      V(rand() - 0.5, rand() * 0.84, rand() - 0.5).multiplyScalar(0.016),
      0.002 + rand() * 0.011,
      28,
    )
  }
  const guide = (f, i) => {
    f = Math.max(0, Math.min(1079.999, f))
    return trace[Math.floor(f)][i].clone().lerp(trace[Math.floor(f) + 1][i], f % 1)
  }
  // Billowed spray travels with the local sheet, then separates and falls as mist.
  const foam = []
  for (const { base, start, rise, stay, width } of waves) {
    for (let i = 0; i < Math.round(450 * width); i++) {
      const u = rand(),
        [p, a, b] = base[Math.floor(112 * u)]
      const edge = rand() < 0.5 ? 1 : -1
      const pos = p
        .clone()
        .addScaledVector(a, edge * width * (0.25 + 0.23 * rand()))
        .addScaledVector(b, width * (rand() - 0.5) * 0.32)
      foam.push([
        start + rise * u + stay * rand(),
        12 + 18 * rand(),
        pos,
        V(rand() - 0.5, rand() * 0.68, rand() - 0.5).multiplyScalar(0.023),
        width * (0.07 + 0.36 * rand()),
        0.48 + rand() * 0.52,
        rand(),
      ])
    }
  }
  for (const { t, origin, side, up, life, angle } of sprays) {
    if (up < 0.2) continue
    for (let i = 0; i < 11; i++) {
      const vel = V(Math.cos(angle) * side * 0.87, up * 2.38, Math.sin(angle) * side * 0.87).multiplyScalar(
        (rand() * 0.58 + 0.5) / life,
      )
      const mist = i % 5 === 0
      foam.push([
        t + rand() * 8,
        life * (mist ? 1.45 : 0.74),
        origin.clone(),
        vel,
        Math.min(1, up) * (0.116 + rand() * (mist ? 0.96 : 0.44)),
        mist ? 0.085 : 0.59,
        rand(),
      ])
    }
  }
  const geo = new T.BufferGeometry()
  const slots = foam.length,
    coords = new Float32Array(slots * 3),
    params = new Float32Array(slots * 3)
  geo.setAttribute('position', new T.BufferAttribute(coords, 3))
  geo.setAttribute('params', new T.BufferAttribute(params, 3))
  const mist = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { noiseMap: { value: map }, time: { value: 0 }, res: { value: 1 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec3 params;varying vec3 a;uniform float res;void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*p;gl_PointSize=clamp(params.x*res*1.64/(-p.z),1.,360.);
  a=params;}`,
      fragmentShader: `uniform sampler2D noiseMap;uniform float time;varying vec3 a;
 void main(){
  vec2 p=gl_PointCoord-.5;
  vec3 n=texture2D(noiseMap,p*.36+vec2(a.z*7.,a.z+time*.0016)).rgb;
  float d=length(p)*2.+.51*(n.r-.5);
  float l=1.-smoothstep(.27,.98,d);
  float k=clamp(2.3*n.g+.91*n.b-.88,0.,1.);
  gl_FragColor=vec4(mix(vec3(.47,.71,.79),vec3(1.),n.b*.86+.13),l*k*a.y);
 }`,
    }),
  )
  mist.frustumCulled = false
  mist.renderOrder = 7
  mist.onBeforeRender = (renderer) => {
    mist.material.uniforms.res.value = renderer.domElement.height
  }
  root.add(mist)
  function seek(f, { cancelAt = Infinity, outcome = 'hit', core = false } = {}) {
    root.visible = f < cancelAt
    if (!root.visible) return
    const impact = outcome === 'hit'
    for (const { mesh, start, expand, life, depth } of ponds) {
      const age = f - start
      mesh.visible = age >= 0 && age < life
      const u = mesh.material.uniforms
      u.age.value = age
      u.radius.value = 0.06 + 0.9 * (1 - (1 - sat(age / expand)) ** 2)
      u.fade.value = sat(age / 5) * sat((life - age) / (life * 0.33)) * depth
    }
    for (const { mesh, base, start, rise, stay, drain, width, strength } of waves) {
      const t = f - start
      mesh.visible = t >= 0 && t < rise + stay + drain
      if (!mesh.visible) continue
      const u = mesh.material.uniforms
      u.time.value = t
      u.gain.value = strength * sat(((rise + stay + drain - t) / drain) * 1.36)
      u.front.value = t / rise + 0.035
      u.tail.value =
        start === 342 ? Math.max(-0.05, (t - 30) / 77) : Math.max(-0.05, (t - rise - stay) / drain)
      const p = mesh.geometry.attributes.position
      for (let i = 0; i <= 112; i++) {
        const [o, a, b] = base[i],
          k = i / 112
        const erosion = sat((t - k * rise - stay) / drain)
        for (let j = 0; j < 7; j++) {
          const v = j / 6 - 0.5
          const l =
            width *
            (v * (0.89 + 0.16 * Math.sin(k * 37 - t * 0.29) + 0.09 * Math.cos(k * 61 + v * 5 + t * 0.19)) +
              0.05 * Math.sin(k * 33 - t * 0.21))
          const q = width * (v * v * 0.81 + 0.087 * Math.cos(k * 29 + v * 5 - t * 0.31))
          p.setXYZ(
            7 * i + j,
            o.x + a.x * l + b.x * q,
            o.y + a.y * l + b.y * q - 0.34 * erosion ** 2,
            o.z + a.z * l + b.z * q,
          )
        }
      }
      p.needsUpdate = true
    }
    let cap = 0
    if (!core)
      for (const [start, life, p, v, size, alpha, seed] of foam) {
        const t = f - start
        if (t <= 0 || t >= life) continue
        const u = t / life
        const y = p.y + t * v.y - 0.00143 * t * t
        if (y < -0.12) continue
        geo.attributes.position.setXYZ(cap, p.x + t * v.x, y, p.z + t * v.z)
        geo.attributes.params.setXYZ(cap++, size * (0.54 + u), alpha * Math.sin(Math.PI * u) ** 0.67, seed)
      }
    geo.setDrawRange(0, cap)
    geo.attributes.position.needsUpdate = geo.attributes.params.needsUpdate = true
    mist.material.uniforms.time.value = f
    let n = 0
    const pos = batch.attributes.position
    if (!core)
      for (const { t, origin, side, up, life, angle, w, seed } of sprays) {
        const u = (f - t) / life
        if (u < 0 || u >= 1) continue
        for (let i = 0; i <= 16; i++) {
          const k = i / 16,
            r = u * (0.06 + 0.94 * k),
            x = side * r
          const y = up * 4 * r * (1 - r) * sat((1 - u) * 4)
          const wide = w * 2.18 * (1 - k ** 2) * Math.sin(Math.PI * u) ** 0.75 * sat((0.9 - u) * 5)
          for (let j = 0; j <= 6; j++) {
            const offset = (j / 6 - 0.5 + 0.231 * Math.sin(k * 20 + seed + u * 13)) * wide
            pos.setXYZ(
              stride * n + 7 * i + j,
              origin.x + x * Math.cos(angle) + offset,
              origin.y + y + offset * 0.55 * Math.sin(angle),
              origin.z + x * Math.sin(angle) + 0.14 * offset,
            )
          }
        }
        n++
      }
    batch.setDrawRange(0, n * jets.index.count)
    pos.needsUpdate = !!n
    plume.visible = !!n
    plume.material.uniforms.time.value = f
    beads.count = 0
    function pearl(p, d, r, l, c) {
      if (beads.count >= beads.instanceMatrix.count) return
      obj.position.copy(p)
      obj.scale.set(r, l, r)
      obj.quaternion.setFromUnitVectors(Y, d.normalize())
      obj.updateMatrix()
      beads.setMatrixAt(beads.count, obj.matrix)
      beads.setColorAt(beads.count++, color.setRGB(0.56 * c, 0.87 * c, c))
    }
    if (!core)
      for (const { start, p, v, r, life, glow } of bubbles) {
        const age = f - start
        if (age < 0 || age >= life) continue
        const loc = p.clone().addScaledVector(v, age)
        loc.y -= 0.0027 * age * age
        if (loc.y < 0.012) continue
        const velocity = v.clone()
        velocity.y -= 0.0054 * age
        const size = r * (1 - (age / life) ** 2)
        pearl(loc, velocity, size, size * (1 + velocity.length() * 9), 0.39 + glow * 0.95)
      }
    const a = guide(f, 0),
      b = guide(f, 1)
    const coat = sat((f - 105) / 32) * sat((853 - f) / 65)
    const speed = b.distanceTo(guide(f - 1, 1))
    const p = trail.geometry.attributes.position
    for (let i = 0; i <= 36; i++) {
      const t = f - (1 - i / 36) * (f > 500 ? 6 : 4.5),
        h = guide(t, 0),
        tip = guide(t, 1)
      for (let j = 0; j <= 6; j++) {
        const xyz = h.clone().lerp(tip, 0.27 + (0.73 * j) / 6)
        p.setXYZ(i * 7 + j, xyz.x, xyz.y, xyz.z)
      }
    }
    p.needsUpdate = true
    trail.material.uniforms.gain.value = coat * sat(speed * 4) * 0.86
    trail.material.uniforms.time.value = f
    if (coat > 0.01) {
      const mid = guide(f, 2)
      function steel(u) {
        return a
          .clone()
          .lerp(b, u)
          .addScaledVector(mid.clone().sub(a.clone().lerp(b, 0.5)), 4 * u * (1 - u))
      }
      for (let i = 1; i < 10; i++) {
        const h = steel(i / 10),
          t = steel((i + 1) / 10)
        pearl(h.clone().lerp(t, 0.5), t.clone().sub(h), 0.0085 * coat, 0.052, 1.44)
      }
      for (let i = 0; i < 27; i++) {
        const phase = i * 1.69 + f * 0.29
        const point = steel(0.18 + (0.81 * i) / 27)
        point.add(V(0.011 * Math.cos(phase), 0.014 * Math.sin(phase), 0.011 * Math.cos(phase)))
        pearl(point, Y, 0.003 * coat, 0.006, 0.85)
      }
    }
    beads.instanceMatrix.needsUpdate = true
    if (beads.instanceColor) beads.instanceColor.needsUpdate = true
    let index = 0,
      peak = 0
    const spark = (p, amount, scale) => {
      if (amount < 0.001 || index >= flares.length) return
      const m = flares[index++]
      m.position.copy(p)
      m.position.z += 0.075
      m.visible = true
      m.material.uniforms.bright.value = amount
      m.material.uniforms.size.value.set(scale * 1.7, scale)
      if (amount > peak) {
        peak = amount
        glow.position.copy(p)
      }
    }
    const envelope = (frame, d) => Math.exp(-(((f - frame) / d) ** 2))
    const charge = sat((f - 96) / 15) * sat((290 - f) / 34)
    spark(
      a.clone().lerp(b, 0.21 + 0.71 * sat((f - 141) / 137)),
      charge * (0.59 + 0.1 * Math.sin(f * 0.24) + 0.86 * envelope(137, 7)),
      1.81,
    )
    spark(
      a.clone().lerp(b, 0.28),
      1.62 * envelope(311, 5) + 1.98 * envelope(610, 9) + 0.67 * envelope(614, 21),
      2.38,
    )
    for (const [time, x, y, z, power] of [
      [346, -0.43, 0.46, -0.11, 1.7],
      [503, 0.33, 0.32, 0.29, 1.72],
      [656, 2.07, 0.51, 8.11, 3.2],
    ])
      spark(V(x, y, z), power * envelope(time, 6), 2.75)
    if (impact) for (const [h, x, z] of victims) spark(V(x, 0.95, z), 2.31 * envelope(h, 3.55), 2.1)
    for (; index < flares.length; index++) flares[index].visible = false
    glow.intensity = peak * (f < 300 ? 0.113 : 0.84)
  }
  return { root, seek }
}
