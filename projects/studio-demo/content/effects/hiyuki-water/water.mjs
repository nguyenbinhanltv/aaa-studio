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
 vec4 striae=texture2D(noiseMap,vec2(u*.36-time*.006,y*.69)+curl.ab*.12+w.gr*.056);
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
 vec3 deep=mix(vec3(.014,.061,.15),vec3(.16,.46,.69),reflection);
 vec3 color=deep+vec3(.86,.93,.95)*(.31*glass+.24*rib+.16*striae.r);
 color+=vec3(.97,.985,1.)*(foam*(.54+spray.g*.56)+pow(glass,4.)*.58);
 float contour=smoothstep(.57,.95,edge);
 color+=vec3(.224,.73,1.)*contour+vec3(.913,.974,1.)*exp(-abs(edge-.79)*51.);
 float longRibs=texture2D(noiseMap,vec2(u*.29-time*.006,y*1.25+curl.b*.05)).r;
 color+=vec3(.35,.37,.4)*pow(longRibs,3.);
 color+=vec3(.48,.51,.53)*smoothstep(.15,.78,longRibs+striae.a*.28)*(.7+thin*.3);
 float alpha=cover*(.19+contour*.24+foam*.56+glass*.25+rib*.17+thin*.16);
 alpha*=smoothstep(.04,.42,striae.b*.51+spray.g*.22+longRibs*.36);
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
 float r=length(uv)+.135*(n.b-.5)+.067*(q.g-.5);
 float d=radius-r;
 if(d<-.024)discard;
 float wave=sin(d*81.+age*.086+n.g*2.)*.5+.5;
 float normal=n.y*.64+q.x*.36+.13*wave;
 float glint=pow(max(0.,1.-abs(uv.x+.53+uv.y*.29+.45*(q.y-.5))),6.);
 float shine=pow(max(0.,normal),7.)+glint*(.13+2.8*pow(n.x,4.));
 float ring=exp(-abs(d)*43.)+.37*exp(-abs(d-.085)*56.);
 float crest=ring*smoothstep(.21,.7,q.r+n.r*.32);
 float k=exp(-age*.025);
 vec3 c=vec3(.088,.083,.083)+vec3(.14,.18,.2)*wave*k*.4+shine*vec3(.36,.38,.4)+crest*(.09+.88*k)+k*pow(q.b,3.5)*.82;
 gl_FragColor=vec4(c,fade*(.37+.39*crest+.14*wave)*smoothstep(-.024,.023,d));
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
  puddle(341, -0.21, -0.57, 2.06, 53, 249, 0.96)
  puddle(441, 0.47, 0.81, 0.86, 26, 84, 0.91)
  puddle(501, 0.48, 0.33, 0.62, 24, 61, 0.52)
  puddle(653, 2.04, 8.49, 2.94, 59, 226, 1)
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
        0.002 + rand() ** 3 * 0.014,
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
        up = height * (0.32 + 0.72 * rand()),
        side = radius * (0.2 + rand()),
        life = duration * (0.48 + 0.5 * rand())
      const t = start + rand() * duration * (start >= 653 ? .21 : .39)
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
          0.003 + rand() ** 3 * 0.018,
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
  // Curves in stage space. The first break follows the tip out of the low sweep.
  wave(337, 5, 7, 12, .56, [
    [.34,.54,.35],[-.17,.26,.53],[-.98,.34,.39],[-1.49,.81,.07],
    [-1.56,1.19,-.22],[-1.33,1.49,-.29],[-1.14,1.49,-.27]
  ],.86)
  // A single moving head crests above the left shoulder and drains to the right.
  wave(351, 91, 2, 13, .257, [
    [-.73,.04,.04],[-.91,.57,-.08],[-.98,1.26,-.32],[-.75,1.43,-.59],
    [-.18,1.34,-.68],[.54,1.2,-.53],[.95,1.34,-.27],[.71,.85,.33],[.47,.05,.81]
  ],.81,1)
  wave(418,26,5,16,.252,[[.77,1.19,-.37],[1.03,1.48,-.22],[.89,1.27,.02],[.47,.02,.81]],.89,1)
  // Continuous S turn. Preserve the first high curl until after the second pass.
  wave(499, 18, 7, 20, .409, [
    [-.31,.04,.12],[.52,.16,.31],[1.07,.49,.72],[1.06,1.12,1.35],
    [.61,1.48,1.69],[.74,1.69,1.84],[1.06,1.62,1.98],[.84,1.34,2.14]
  ],.9,1)
  wave(515,17,9,21,.49, [
    [.73,1.55,1.67],[1.28,1.26,2.04],[1.56,.87,2.57],[1.06,.78,2.86],
    [-.24,.89,2.99],[-1.49,.93,2.93],[-2.15,1.11,3.18],[-2.31,1.23,3.57]
  ],.97)
  wave(537,17,6,19,.604, [
    [-1.96,1.1,3.34],[-2.33,1.25,3.54],[-2.24,1.11,4.21],
    [-1.57,.91,4.72],[-.25,.82,4.93],[1.22,.89,4.66],[2.05,1.06,4.21],[2.04,1.22,3.91]
  ],.99)
  // Narrow streams drawn toward the raised grip, prior to the downstroke.
  wave(588, 25, 7, 18,.142, [
    [.15,3.91,4.36],[.66,3.99,4.45],[.92,3.76,4.71],[1.26,3.52,4.89],[1.87,3.43,5.04]
  ],.78,1)
  wave(590, 21, 9, 16,.178, [
    [2.66,4.76,4.25],[2.71,4.27,4.48],[2.59,3.69,4.84],[2.33,3.49,4.99],[1.83,3.4,5.13]
  ],.91,1)
  wave(597, 19, 4, 13,.174, [
    [.47,2.92,5.27],[.71,2.89,5.22],[1.14,3.08,5.18],[1.51,3.33,5.08],[1.89,3.44,5.09]
  ],.89,1)
  // Staggered vertical cuts. Keep the air between the two crescents open.
  wave(640, 7, 3, 22,.763, [
    [1.04,3.57,5.76],[1.88,3.58,5.79],[2.48,3.34,5.97],
    [2.79,2.8,6.14],[2.77,2.15,6.52],[2.32,1.74,6.94],
    [1.75,1.57,7.11],[1.34,1.68,7.25]
  ],.94)
  wave(647, 7, 11, 25,.866, [
    [1.22,1.63,7.06],[1.59,2.08,7.34],[2.39,2.28,7.73],[3.02,2.04,8.04],
    [3.26,1.42,8.45],[2.91,.65,8.74],[2.28,.16,8.88],[1.94,.025,8.85]
  ],1)
  wave(652, 10, 8, 19,.429, [
    [2.23,.03,8.86],[1.33,.17,8.84],[.78,.68,8.57],[.75,1.38,8.21],
    [1.18,1.91,7.95],[1.82,2.18,7.76],[2.47,2.16,7.72]
  ],.71)
  fountain(130,.01,1.063,.37,.155,.27,11,21)
  fountain(310,.1,1.967,-.32,.15,.4,9,24)
  fountain(343,-.48,.014,.08,.77,1.09,23,34)
  fountain(441,.47,.02,.81,.39,.57,15,31)
  fountain(500,.43,.02,.28,.24,.41,8,22)
  fountain(653,2.06,.04,8.81,.67,2.1,30,27)
  fountain(660,2.04,.04,8.66,2.35,1.88,90,56)
  fountain(663,2.09,.04,8.57,1.35,2.35,34,41)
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
 float z=exp(-d*8.)*.7+exp(-d*22.)*1.72+exp(-length(vec2(p.x,p.y*40.))*3.3)+exp(-length(vec2(p.x*7.,p.y))*7.);
 gl_FragColor=vec4(vec3(.54,.753,1.)*z*bright*(1.-smoothstep(.78,1.,d)),1.);}`,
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
        width * (0.031 + 0.19 * rand()),
        0.24 + rand() * 0.41,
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
        life * (mist ? 1.31 : 0.72),
        origin.clone(),
        vel,
        Math.min(1, up) * (0.072 + rand() * (mist ? 0.75 : 0.287)),
        mist ? 0.051 : 0.39,
        rand(),
      ])
    }
  }
  // Low cloud kicked outward by the cut, then isolated hanging spray as the crest tears.
  for (let i=0;i<510;i++) {
    const angle=tau*rand(), late=i>=305
    const r=late ? rand()*.86 : .16+rand()*.23
    const velocity=late ? .016*rand() : .032+.066*rand()
    foam.push([
      late ? 687+rand()*16 : 652+rand()*6, late ? 27+rand()*26 : 16+rand()*15,
      V(2.06+Math.cos(angle)*r,late ? .23+1.24*rand() : .046,8.72+Math.sin(angle)*r),
      V(Math.cos(angle)*velocity, late ? .043+rand()*.031 : .016+rand()*.018,Math.sin(angle)*velocity),
      .24+rand()*.68, late ? .067 : .084,rand()
    ])
  }
  // Fine ballistic spindrift follows each moving crest. It avoids a uniform solid circle.
  for(const [start,end,radius,x,z] of [[342,401,1.82,-.23,-.49],[653,737,2.63,2.05,8.58]]) {
    for(let j=0;j<1320;j++){
      const phi=rand()*tau, age=rand()*(end-start), k=1-(1-age/(end-start))**2
      const r=radius*(.2+.8*k)*(.66+.33*rand()), speed=rand()*.041
      drop(start+age,V(x+r*Math.cos(phi),.021,z+r*Math.sin(phi)),
        V(speed*Math.cos(phi),(.028+.049*rand())*(1-.46*k),speed*Math.sin(phi)),
        .003+.01*rand()**2,10+rand()*16)
    }
  }
  // A fan of refracted caustics contracts on the sword hand in the held pose.
  const suction=new T.Mesh(new T.PlaneGeometry(3.48,3.48),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{noiseMap:{value:map},age:{value:0}},
    vertexShader:`varying vec2 st; void main(){st=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 st;uniform float age;uniform sampler2D noiseMap;
    void main(){
      vec2 v=2.*st-1.;
      float a=atan(v.y,v.x)/6.2831853+.5,r=length(v);
      float phase=smoothstep(0.,.57,age);
      vec4 n=texture2D(noiseMap,vec2(2.*a,r*.18+age*.36));
      float fringe=abs(r-.41+.29*phase+.12*(n.y-.5));
      float ring=exp(-fringe*11.)*smoothstep(.36,.82,n.r)*smoothstep(0.,.21,age)*(1.-smoothstep(.42,.71,age));
      float lens=exp(-abs(r-.328)*112.)*pow(abs(cos(a*6.283)),5.)*smoothstep(.41,.57,age)*(1.-smoothstep(.77,1.,age));
      float glint=exp(-r*3.3)*pow(abs(cos(25.133*a+.3)),13.)*smoothstep(.29,.53,age)*(1.-smoothstep(.61,.94,age));
      gl_FragColor=vec4(vec3(.4,.78,1.),ring*.8+lens*.38+glint*.65);
    }`
  }))
  suction.renderOrder=7
  root.add(suction)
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
  gl_FragColor=vec4(mix(vec3(.69,.72,.74),vec3(1.),n.b*.86+.13),l*k*a.y);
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
    suction.visible=!core && f>=586 && f<636
    if(suction.visible) {
      suction.position.copy(guide(f,0))
      suction.material.uniforms.age.value=(f-586)/50
    }
    // The dense plume scatters light. Attenuate overlapping sheets after the first break.
    const crest = T.MathUtils.smoothstep(f,663,684)
    const drain = T.MathUtils.smoothstep(f,696,711)
    const dash = T.MathUtils.smoothstep(f,493,516)*(1-T.MathUtils.smoothstep(f,556,577))
    const impact = outcome === 'hit'
    for (const { mesh, start, expand, life, depth } of ponds) {
      const age = f - start
      mesh.visible = age >= 0 && age < life
      const u = mesh.material.uniforms
      u.age.value = age
      u.radius.value = 0.05 + 0.9 * (1 - (1 - sat(age / expand)) ** 2)
      u.fade.value = sat(age / 5) * sat((life - age) / (life * 0.33)) * depth
    }
    for (const { mesh, base, start, rise, stay, drain, width, strength } of waves) {
      const t = f - start
      mesh.visible = t >= 0 && t < rise + stay + drain
      if (!mesh.visible) continue
      const u = mesh.material.uniforms
      u.time.value = t
      u.gain.value = strength * (1-.17*dash) * sat(((rise + stay + drain - t) / drain) * 1.36)
      u.front.value = t / rise + 0.035
      u.tail.value =
        start === 351 ? Math.max(-0.05, (t - 29) / 87) : Math.max(-0.05, (t - rise - stay) / drain)
      const p = mesh.geometry.attributes.position
      for (let i = 0; i <= 112; i++) {
        const [o, a, b] = base[i],
          k = i / 112
        const erosion = sat((t - k * rise - stay) / drain)
        for (let j = 0; j < 7; j++) {
          const v = j / 6 - 0.5
          const l =
            width *
            (v * (0.89 + 0.073 * Math.sin(k * 37 - t * 0.29) + 0.04 * Math.cos(k * 61 + v * 5 + t * 0.19)) +
              0.028 * Math.sin(k * 33 - t * 0.21))
          const q = width * (v * v * 0.44 + 0.038 * Math.cos(k * 29 + v * 5 - t * 0.31))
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
        geo.attributes.params.setXYZ(cap++, size * (0.54 + u), alpha * (1-.34*crest) * Math.sin(Math.PI * u) ** 0.67, seed)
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
            r = u * (0.05 + 0.94 * k),
            x = side * r * (t>=660 ? .72 : 1)
          const y = up * (t>=660 ? (1-(1-u)**4)*k*sat((.95-u)*3.5) : 4*r*(1-r)*sat((1-u)*4))
          const wide = w * (t>=660 ? 2.21 : 2.18) * (1 - k ** 2) * Math.sin(Math.PI * u) ** 0.75 * sat((0.87 - u) * 4.5)
          for (let j = 0; j <= 6; j++) {
            const offset = (j / 6 - 0.5 + 0.112 * Math.sin(k * 20 + seed + u * 13)) * wide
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
    plume.material.uniforms.gain.value = (1-.55*crest)*(1-.8*drain)*(1-.23*dash)
    beads.count = 0
    function pearl(p, d, r, l, c) {
      if (beads.count >= beads.instanceMatrix.count) return
      obj.position.copy(p)
      obj.scale.set(r, l, r)
      obj.quaternion.setFromUnitVectors(Y, d.normalize())
      obj.updateMatrix()
      beads.setMatrixAt(beads.count, obj.matrix)
      beads.setColorAt(beads.count++, color.setRGB(0.83 * c, 0.926 * c, c))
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
        pearl(loc, velocity, size, size * (1 + velocity.length() * 9), 0.21 + glow * 0.89)
      }
    const a = guide(f, 0),
      b = guide(f, 1)
    const coat = sat((f - 105) / 32) * sat((853 - f) / 65)
    const speed = b.distanceTo(guide(f - 1, 1))
    const p = trail.geometry.attributes.position
    for (let i = 0; i <= 36; i++) {
      const t = f - (1 - i / 36) * (f >= 635 && f <= 660 ? 2.6 : f > 500 ? 3.7 : 2.8),
        h = guide(t, 0),
        tip = guide(t, 1)
      for (let j = 0; j <= 6; j++) {
        const xyz = h.clone().lerp(tip, 0.27 + (0.73 * j) / 6)
        p.setXYZ(i * 7 + j, xyz.x, xyz.y, xyz.z)
      }
    }
    p.needsUpdate = true
    trail.material.uniforms.gain.value = (coat + .39*sat((f-940)/5)*sat((959-f)/8)) * sat(speed * 4) * 0.61
    trail.material.uniforms.time.value = f
    if (coat > 0.01) {
      const mid = guide(f, 2)
      // Sliding specular curl before the blade fills.
      if(f>98 && f<144){
        const e=Math.sin(Math.PI*(f-98)/46)
        for(let j=0;j<38;j++){
          const u=j/37, theta=(u-.5)*3.05+f*.034
          const h=mid.clone().add(V(.31*Math.cos(theta),.17*Math.sin(theta),.21*Math.cos(theta+.7)))
          pearl(h,V(-.31*Math.sin(theta),.17*Math.cos(theta),-.21*Math.sin(theta+.7)),.012*e,.019,1.31)
        }
      }
      function steel(u) {
        return a
          .clone()
          .lerp(b, u)
          .addScaledVector(mid.clone().sub(a.clone().lerp(b, 0.5)), 4 * u * (1 - u))
      }
      for (let i = 1; i < 10; i++) {
        const h = steel(i / 10),
          t = steel((i + 1) / 10)
        pearl(h.clone().lerp(t, 0.5), t.clone().sub(h), 0.011 * coat, 0.052, 1.44)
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
      charge * (0.32 + 0.078 * Math.sin(f * 0.24) + 1.29 * envelope(131, 1.72)),
      1.81,
    )
    spark(
      a.clone().lerp(b, f>560 ? .035 : 0.16),
      1.02 * envelope(312, 3.5) + 1.24 * envelope(609, 2.46) + .41 * envelope(619, 17),
      f>560 ? 3.45+1.82*envelope(609, 2.1) : 2.05,
    )
    for (const [time, x, y, z, power] of [
      [347, -0.32, 0.31, 0.19, .83],
      [502, 0.33, 0.32, 0.29, .75],
      [657, 2.02, 0.19, 8.81, 1.16],
    ])
      spark(V(x, y, z), power * envelope(time, 6), 2.75)
    spark(V(2.12,.56,8.74),.8*envelope(662,1.88),3.33)
    if (impact) {
      for(const [h,x,z] of victims.slice(0,2)){
        const flash=h===529?527:551
        spark(V(x,.95,z), 0.74*envelope(h,6),2.7)
        spark(guide(f,2), 1.18*envelope(flash,1.8),4.25)
      }
    }
    for (; index < flares.length; index++) flares[index].visible = false
    glow.intensity = peak * (f < 300 ? 0.113 : 0.52)
  }
  return { root, seek }
}
