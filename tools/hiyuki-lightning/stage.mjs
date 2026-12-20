import * as T from 'three'
import { sample, contacts, hits } from './score.mjs'
const V = (...a) => new T.Vector3(...a)
export function stage(scene) {
  scene.background = new T.Color(0x192545)
  const sky = new T.Mesh(
    new T.SphereGeometry(62, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 world;void main(){world=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 world;
  void main(){
   vec3 d=normalize(world-cameraPosition);
   float a=atan(d.z,d.x);
   vec3 col=mix(vec3(.35,.46,.67),vec3(.024,.064,.18),smoothstep(-.13,.42,d.y));
   for(int i=0;i<3;i++){
    float k=float(i);
    float x=a+1.8*k;
    float ridges=.18-.055*k+.039*sin(9.*x)+.018*sin(18.*x)+.008*cos(41.*x)+.005*cos(71.*x)+.002*sin(193.*x);
    vec3 rock=mix(vec3(.143,.211,.361),vec3(.056,.102,.212),k*.5);
    col=mix(col,mix(rock,vec3(.25,.32,.475),smoothstep(.02,.18,ridges-d.y)),1.-smoothstep(ridges,ridges+.003,d.y));
   }
   gl_FragColor=vec4(col,1.);
  }`,
    }),
  )
  scene.add(sky)
  scene.fog = new T.FogExp2(0x34486a, 0.056)
  const sun = new T.DirectionalLight(0xffeddb, 2.15)
  sun.position.set(-4, 7, 5)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -5, right: 5, bottom: -5, top: 5, near: 0.1, far: 24 })
  sun.shadow.normalBias = 0.012
  sun.shadow.bias = -0.0003
  const rim = new T.DirectionalLight(0xbcdfff, 3.4)
  rim.position.set(3, 4, -2)
  scene.add(new T.HemisphereLight(0xe0efff, 0xa5b0d6, 1.46), sun, rim)
  const ground = new T.Mesh(
    new T.PlaneGeometry(90, 90),
    new T.ShaderMaterial({
      transparent: true,
      vertexShader: `varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 p;
 float hash(vec2 p){return fract(sin(dot(p,vec2(34.1,91.47)))*29347.32);}
 void main(){
 vec2 coord=p.xz-vec2(0.,1.);
 float r=length(coord);
 vec2 q=coord*vec2(.87,1.22);
 vec2 d=abs(fract(q)-.5);
 float lip=smoothstep(.49,.499,max(d.x,d.y));
 float v=hash(floor(q));
 vec3 c=mix(vec3(.084,.108,.155),vec3(.16,.192,.257),v*.42+.34);
 c+=.016*hash(floor(q*220.));
 c+=vec3(.035,.04,.064)*(1.-smoothstep(0.,5.,r));
 c*=1.-.48*lip;
 float a=atan(coord.y,coord.x);
 float lines=min(min(abs(r-3.51),abs(r-3.38)),abs(r-3.79));
 float metal=1.-smoothstep(.006,.021,lines);
 metal+=smoothstep(.989,1.,cos(a*64.))*step(3.54,r)*step(r,3.69);
 c=mix(c,vec3(.49,.432,.345),metal*.8);
 c+=vec3(.15,.19,.25)*exp(-abs(p.z+1.)*.6)*smoothstep(1.,8.,p.x);
 gl_FragColor=vec4(mix(c,vec3(.204,.282,.416),smoothstep(6.,20.,r)),1.-smoothstep(10.,20.,r));
 }`,
    }),
  )
  ground.renderOrder = -20
  ground.rotation.x = -Math.PI / 2
  scene.add(ground)
  const shadow = new T.Mesh(new T.PlaneGeometry(16, 16), new T.ShadowMaterial({ opacity: 0.52 }))
  shadow.position.y = 0.003
  shadow.rotation.x = -Math.PI / 2
  shadow.receiveShadow = true
  scene.add(shadow)
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, a] of [
    [0, 1],
    [0.22, 0.53],
    [0.55, 0.22],
    [1, 0],
  ])
    g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new T.CanvasTexture(c)
  function shade(w, h) {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex, color: 0x02071a, transparent: true, depthWrite: false }),
    )
    m.rotation.x = -Math.PI / 2
    scene.add(m)
    return m
  }
  const foot = [shade(0.55, 0.71), shade(0.55, 0.71)],
    blob = shade(1.15, 2),
    dummyShade = shade(0.98, 0.98)
  // Court wall and lanterns. Batch architectural elements into one instance list.
  const boxes = []
  function box(x, y, z, w, h, d, color, ry = 0, rx = 0) {
    boxes.push([
      new T.Matrix4().compose(
        V(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(rx, ry, 0, 'YXZ')),
        V(w, h, d),
      ),
      color,
    ])
  }
  const black = 0x151625,
    wood = 0x5b292b,
    brass = 0xb78052
  for (let k = 0; k < 32; k++) {
    const a = (k * Math.PI) / 16,
      x = 9 * Math.cos(a),
      z = 1 + 9 * Math.sin(a)
    for (const y of [0.1, 0.56, 0.86]) box(x, y, z, 0.13, 0.105, 1.84, black, -a)
    const b = a + Math.PI / 32,
      X = 9 * Math.cos(b),
      Z = 1 + 9 * Math.sin(b)
    box(X, 0.55, Z, 0.16, 1.17, 0.16, wood, -b)
    box(X, 1.16, Z, 0.19, 0.08, 0.19, brass, -b)
    if (k % 2) continue
    box(X, 1.54, Z, 0.25, 0.54, 0.25, 0xffc384, -b)
    box(X, 1.234, Z, 0.37, 0.085, 0.37, black, -b)
    box(X, 1.85, Z, 0.49, 0.1, 0.49, black, -b)
    box(X, 1.95, Z, 0.21, 0.12, 0.21, black, -b)
    const lamp = new T.Sprite(
      new T.SpriteMaterial({
        map: tex,
        color: 0xff974d,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.55,
      }),
    )
    lamp.position.set(X * 0.97, 1.54, Z * 0.97)
    lamp.scale.setScalar(2.5)
    scene.add(lamp)
  }
  for (let k = 0; k < 4; k++) {
    const x = 12 + k * 3.9
    for (const z of [-3, 5]) {
      box(x, 3, z, 0.61, 6.55, 0.61, wood)
      box(x, 0.56, z, 0.83, 1.22, 0.83, black)
      box(x, 5.59, z, 0.68, 0.12, 0.68, brass)
    }
    box(x, 5.04, 1, 0.51, 0.28, 10, wood)
    box(x, 6.1, 1, 0.65, 0.39, 10.9, wood)
    box(x, 6.39, 1, 0.82, 0.19, 11.36, black)
    box(x, 5.61, 1, 0.6, 1, 0.72, black)
    for (const z of [-5, 7]) box(x, 6.53, z, 0.82, 0.18, 1.9, black, 0, z < 0 ? 0.17 : -0.17)
  }
  const batched = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), boxes.length)
  boxes.forEach(([m, c], i) => {
    batched.setMatrixAt(i, m)
    batched.setColorAt(i, new T.Color(c))
  })
  scene.add(batched)
  const motes = new T.BufferGeometry(),
    positions = []
  for (let i = 0; i < 480; i++)
    positions.push(Math.sin(27 * i) * 9, (i * 0.3291) % 5, Math.cos(1.71 * i) * 12)
  motes.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const dust = new T.Points(
    motes,
    new T.PointsMaterial({
      size: 0.022,
      color: 0x92c5ff,
      transparent: true,
      opacity: 0.54,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  scene.add(dust)
  const targets = practiceTargets(scene, dummyShade)
  return (f, model, miss) => {
    targets(f, miss)
    const hips = model.getObjectByName('hips').getWorldPosition(V())
    blob.position.set(0, 0.005, hips.z)
    blob.material.opacity = 0.54 / Math.max(hips.y, 1)
    foot.forEach((m, i) => {
      const p = model.getObjectByName(i ? 'footR' : 'footL').getWorldPosition(V())
      m.position.set(p.x, 0.006, p.z)
      m.material.opacity = 0.85 * Math.max(0, 1 - (p.y - 0.149) * 4)
    })
    dust.position.y = f * 0.0016
    dust.rotation.y = f * 0.0007
  }
}

export function practiceTargets(scene, dummyShade) {
  const black = 0x151625
  const target = new T.Group()
  scene.add(target)
  function cyl(y, r, h, c, glow = false) {
    const m = new T.Mesh(
      new T.CylinderGeometry(r, r, h, 36),
      glow
        ? new T.MeshBasicMaterial({ color: c })
        : new T.MeshStandardMaterial({ color: c, metalness: 0.51, roughness: 0.32 }),
    )
    m.position.y = y
    m.castShadow = true
    target.add(m)
    return m
  }
  cyl(0, 0.233, 1.1, 0x333745)
  for (const s of [-1, 1]) {
    cyl(0.51 * s, 0.252, 0.091, 0xbc8d57)
    cyl(0.56 * s, 0.215, 0.03, black)
    cyl(0.424 * s, 0.24, 0.017, 0xffc87c, true)
    for (let i = 0; i < 4; i++) cyl((0.08 + 0.079 * i) * s, 0.235, 0.014, black)
  }
  cyl(0, 0.24, 0.045, 0xffba68, true)
  const tag = new T.Mesh(new T.OctahedronGeometry(0.115), new T.MeshBasicMaterial({ color: 0xffedb7 }))
  tag.position.x = -0.213
  tag.scale.y = 1.8
  target.add(tag)
  const mark = (i) => [hits[i], contacts[i][0], contacts[i][1], -contacts[i][2]]
  const marks = [
    [0, 1.38, 0.577, 0],
    mark(0),
    [42, 1.51, 0.601, -14],
    [53, 1.52, 0.577, 0],
    mark(1),
    [62, 1.66, 0.603, -17],
    [73, 1.78, 0.577, 0],
    mark(2),
    [85, 1.97, 0.805, -18],
    [96, 2.07, 0.68, -5],
    mark(3),
    [117, 2.39, 1.44, -21],
    mark(4),
    [145, 2.93, 2.17, -32],
    mark(5),
    [163, 3.83, 0.25, -89],
    [169, 4.1, 0.43, -117],
    [179, 4.35, 0.253, -90],
    [194, 4.45, 0.253, -90],
  ]
  return (f, miss) => {
    const [z, h, angle] = sample(marks, f)
    target.position.set(0, h, z)
    target.rotation.x = (-angle * Math.PI) / 180
    target.visible = !miss
    if (!dummyShade) return
    dummyShade.visible = !miss
    dummyShade.position.set(0, 0.006, z)
    dummyShade.material.opacity = 0.59 / Math.max(h, 1)
  }
}
