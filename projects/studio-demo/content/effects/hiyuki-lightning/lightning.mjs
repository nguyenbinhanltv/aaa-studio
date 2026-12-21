import * as T from 'three'
import { hits, body, sample as key } from './score.mjs'
const V = (...a) => new T.Vector3(...a),
  clamp = (x) => Math.min(1, Math.max(0, x))
const vert = `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const noise = `
float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
`
const slash = `
varying vec2 v; uniform float age,fin;
${noise}
void main(){
 float u=v.x;
 float head=smoothstep(-2.7,1.1,age)*.78 + .38*smoothstep(.5,16.,age);
 float pulse=exp(-abs(age-1.4)*.42);
 float lifetime=(.39+1.28*pulse)*(1.-smoothstep(7.,17.+fin*12.,age));
 float span=smoothstep(0.,.38,u)*(1.-smoothstep(.73,1.,u));
 float lead=1.-smoothstep(head-.13,head,u);
 float trail=smoothstep(-.04,.18,u)*lead*lifetime;
 float x=u*11.-age*.24;
 float y=v.y;
 float warp=(n(vec2(x*.36,y*3.))-.5)*.17;
 float grain=n(vec2(x,y*21.+warp*6.))*.63+n(vec2(x*3.,y*53.))*.37;
 float edge=.78+warp*.23;
 float d=y-edge;
 float body=smoothstep(.00,.55,y+.38*grain+warp-.30*(1.-span))*(1.-smoothstep(.69,.82,y));
 float filament=.85+.25*sin(x*1.5+y*87.+warp*43.);
 float brush=body*filament*max(0.,grain*2.3-.68)*span;
 float hot=exp(-abs(d)*96.)*2.4+exp(-abs(d)*22.)*.6;
 float rim=exp(-abs(d-.077-warp*.28)*210.)*step(.48,grain);
 float haze=exp(-abs(d)*7.)*.37;
 vec3 base=mix(vec3(.024,.215,1.),vec3(.61,.48,1.),fin);
 vec3 bright=mix(vec3(.224,.73,1.),vec3(.913,.974,1.),fin);
 float gate=smoothstep(.15,.5,grain+span*.6-(1.-lifetime)*.53);
 vec3 col=base*(brush*1.52+haze*1.48)+bright*(hot+rim*.84+brush*.26)+vec3(.7,.85,1.)*pow(max(0.,grain),5.)*body;
 col+=vec3(1.,.089,.263)*rim*fin*1.8;
 gl_FragColor=vec4(col*trail*gate*(.86+fin*.1),1.);
}`
function add(uniforms, frag) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: vert,
    fragmentShader: frag,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    forceSinglePass: true,
  })
}
function ribbon(points) {
  const g = new T.BufferGeometry(),
    p = [],
    uv = [],
    idx = []
  points.forEach(([a, b], i) => {
    p.push(...a.toArray(), ...b.toArray())
    const u = i / (points.length - 1)
    uv.push(u, 0, u, 1)
    const j = i * 2
    if (i) idx.push(j - 2, j - 1, j, j - 1, j, j + 1)
  })
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}
export function create(trace) {
  const root = new T.Group(),
    events = []
  let seed = 859
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const flashTex = new T.CanvasTexture(
    (() => {
      const c = document.createElement('canvas')
      c.width = c.height = 256
      const ctx = c.getContext('2d'),
        gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
      for (const [r, a] of [
        [0, 1],
        [0.08, 0.93],
        [0.2, 0.55],
        [0.44, 0.16],
        [0.8, 0.025],
        [1, 0],
      ])
        gradient.addColorStop(r, 'rgba(255,255,255,' + a + ')')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 256, 256)
      return c
    })(),
  )
  const glow = (pos, color) => {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: flashTex,
        color,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    s.position.copy(pos)
    root.add(s)
    return s
  }
  const charge = glow(V(), 0x4d9fff)
  const flare = glow(V(), 0x89baff)
  const light = new T.PointLight(0x246dff, 0, 4, 1.6)
  root.add(light)
  const pool = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      color: 0x174bff,
      map: flashTex,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  pool.rotation.x = -Math.PI / 2
  root.add(pool)
  // One pooled instance buffer for lightning cores, branches, sparks and expanding rings.
  const mat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending })
  const streaks = new T.InstancedMesh(new T.OctahedronGeometry(1), mat, 3200)
  streaks.frustumCulled = false
  root.add(streaks)
  const tmp = new T.Object3D(),
    Y = V(0, 1, 0),
    col = new T.Color(),
    dir = V()
  let count = 0
  function line(a, b, w, brightness, white = false) {
    if (brightness < 0.015 || w < 0.0002) return
    dir.subVectors(b, a)
    tmp.position.lerpVectors(a, b, 0.5)
    tmp.scale.set(w, dir.length() * 0.74, w)
    tmp.quaternion.setFromUnitVectors(Y, dir.normalize())
    tmp.updateMatrix()
    streaks.setMatrixAt(count, tmp.matrix)
    col.setRGB(white ? 0.88 : 0.25, white ? 0.83 : 0.62, 1).multiplyScalar(brightness)
    streaks.setColorAt(count++, col)
  }
  for (const [i, h] of hits.entries()) {
    const fin = i === 5,
      down = i === 1 || fin
    const size = fin ? 2.02 : i === 4 ? 1.62 : i === 1 ? 1.29 : 1.39
    const hit = trace[h][0].clone().lerp(trace[h][1], 0.89)
    const center = V(
      hit.x,
      fin ? 1.33 : i === 4 ? 1.42 : i === 1 ? 1.01 : 1.19,
      key(body, h)[0] + (fin ? 0.26 : 0.18),
    )
    const sample = (u) => {
      const angle = (u * (fin ? 4.66 : i === 1 ? 4.7 : 5.5) - (fin ? 2.46 : 1.96)) * (down ? -1 : 1)
      const pitch = [0.12, -0.99, 0.09, 0.12, 0.06, -0.18][i]
      return V(Math.sin(angle) * pitch, Math.sin(angle) * Math.sqrt(1 - pitch * pitch), Math.cos(angle))
    }
    const points = Array.from({ length: 121 }, (_, j) => {
      const u = j / 120,
        d = sample(u),
        amp = Math.sin(Math.PI * u) ** 0.65
      const radius = size * (0.87 + 0.14 * amp)
      return [
        center.clone().addScaledVector(d, radius - size * 0.64 * amp),
        center.clone().addScaledVector(d, radius + size * 0.16 * amp),
      ]
    })
    const sweep = new T.Mesh(ribbon(points), add({ age: { value: 0 }, fin: { value: +fin } }, slash))
    root.add(sweep)
    // The narrow inner ribbon is sampled from the exported blade in world space.
    const path = []
    for (let j = h - 5; j <= h + 5; j++) {
      const [base, tip] = trace[j]
      path.push([base.clone().lerp(tip, 0.24), base.clone().lerp(tip, 1.075)])
    }
    const inner = new T.CatmullRomCurve3(path.map((p) => p[0])),
      outer = new T.CatmullRomCurve3(path.map((p) => p[1]))
    const strip = Array.from({ length: 81 }, (_, i) => [inner.getPoint(i / 80), outer.getPoint(i / 80)])
    const traceMesh = new T.Mesh(ribbon(strip), add({ age: { value: 0 }, fin: { value: +fin } }, slash))
    root.add(traceMesh)
    const sparks = Array.from({ length: fin ? 104 : 48 }, (_, k) => {
      const floor = k % 3 === 0,
        src = floor ? V(0, 0.04, center.z + rand()) : hit.clone()
      const vel = V(rand() - 0.5, floor ? rand() * 0.86 : rand() - 0.34, rand() - 0.36).multiplyScalar(
        (0.035 + rand() * 0.13) * (fin ? 1.6 : 1),
      )
      return { src, vel, delay: rand() * 4, life: 7 + rand() * 20, width: 0.003 + rand() * 0.009 }
    })
    const bolts = Array.from({ length: 4 }, (_, k) =>
      Array.from({ length: 46 }, (_, j) => {
        const u = 0.03 + k * 0.055 + j / 63
        const p = center
          .clone()
          .addScaledVector(sample(u), size * (0.97 + k * 0.035 + 0.024 * Math.sin(j * 0.8 + k)))
        return p.add(V((rand() - 0.5) * 0.16, (rand() - 0.5) * 0.085, (rand() - 0.5) * 0.08))
      }),
    )
    events.push({ sweep, traceMesh, bolts, sparks, h, hit, fin, center })
  }
  const scars = []
  for (const [start, z, len, angle, wide] of [
    [38, -0.39, 1.74, 0, 0.027],
    [80, 0.43, 1.63, 0.16, 0.023],
    [157, -0.16, 5.75, -0.09, 0.114],
    [158, 2.27, 1.86, 0.89, 0.033],
    [160, 2.12, 1.6, -1.19, 0.033],
    [162, 3.42, 1.46, -0.77, 0.025],
  ]) {
    const points = Array.from({ length: 46 }, (_, j) => {
      const u = j / 45,
        off = (rand() - 0.5) * wide * 1.6 + Math.sin(j * 0.81) * wide
      return V(Math.sin(angle) * len * u + off, 0.016, z + Math.cos(angle) * len * u)
    })
    const shape = ribbon(
      points.map((p, i) => {
        const width = wide * (1.1 - i / 45) * (0.75 + rand()) * 4
        const d = V(Math.cos(angle), 0, -Math.sin(angle))
        return [p.clone().addScaledVector(d, -width), p.clone().addScaledVector(d, width)]
      }),
    )
    const mesh = new T.Mesh(
      shape,
      add(
        { alpha: { value: 1 }, u: { value: 1 }, fin: { value: +(start >= 157) } },
        `
   varying vec2 v;uniform float alpha,u,fin;
   void main(){float d=abs(v.y-.5);
    vec3 c=mix(vec3(.06,.3,1.),vec3(.6,.55,1.),fin);
    gl_FragColor=vec4((c*.52*exp(-d*7.)+c*2.7*exp(-d*42.))*alpha*(1.-smoothstep(u-.05,u,v.x)),1.);}`,
      ),
    )
    root.add(mesh)
    scars.push({ mesh, start })
  }
  // Retain the last few tip samples while the sword winds around the body.
  // The strip lives entirely on the blade's outer third and never leads the steel.
  const bladeStrip = ribbon(Array.from({ length: 33 }, () => [V(), V()]))
  const afterglow = new T.Mesh(
    bladeStrip,
    add(
      { gain: { value: 0 } },
      `
   varying vec2 v;uniform float gain;
   void main(){
    float taper=smoothstep(0.,1.,v.x);
    float line=exp(-abs(v.y-.86)*26.);
    float grain=.72+.28*sin(v.y*105.+v.x*7.);
    vec3 color=vec3(.045,.35,1.)*grain*v.y*v.y + vec3(.42,.8,1.)*line;
    gl_FragColor=vec4(color*gain*taper,1.);
   }`,
    ),
  )
  afterglow.frustumCulled = false
  root.add(afterglow)
  const point = (i, k) => {
    const t = Math.max(0, Math.min(325.999, i)),
      j = Math.floor(t)
    return trace[j][k].clone().lerp(trace[j + 1][k], t - j)
  }
  function seek(f, { outcome = 'hit', cancelAt = Infinity } = {}) {
    root.visible = f < cancelAt
    count = 0
    const impact = outcome === 'hit'
    let intensity = 0,
      focus = V(),
      last = 0
    const [hand, tip] = trace[Math.max(0, Math.min(326, Math.round(f)))]
    const current = point(f, 1)
    const speed = point(f - 1, 1).distanceTo(current)
    const turnGlow = clamp((f - 32) / 5) * clamp((203 - f) / 10)
    const gain = turnGlow * clamp(speed * 6) * (1 + 0.47 * clamp((f - 175) / 6))
    afterglow.visible = gain > 0
    if (afterglow.visible) {
      afterglow.material.uniforms.gain.value = gain * 0.86
      const p = bladeStrip.attributes.position
      for (let j = 0; j <= 32; j++) {
        const t = f - (1 - j / 32) * 6.35
        const b = point(t, 0),
          tip = point(t, 1)
        const inner = b.lerp(tip, 0.56 + 0.36 * (1 - j / 32))
        p.setXYZ(j * 2, inner.x, inner.y, inner.z)
        p.setXYZ(j * 2 + 1, tip.x, tip.y, tip.z)
      }
      p.needsUpdate = true
      const start = point(f, 0).lerp(current, 0.14)
      const mid = start.clone().lerp(current, 0.5)
      line(start, mid, 0.011, gain * 1.82)
      line(mid, current, 0.009, gain * 1.82)
    }
    const pre = clamp((f - 2) / 12) * clamp((38 - f) / 7)
    charge.position.lerpVectors(hand, tip, 0.3)
    charge.scale.set(0.98, 0.43, 1)
    charge.material.opacity = pre * (0.83 + 0.17 * Math.sin(f * 1.7))
    if (pre > 0) {
      let last = hand
      for (let j = 1; j <= 22; j++) {
        const pt = hand.clone().lerp(tip, j / 22)
        const a = j * 1.18 + f * 0.43
        pt.x += 0.036 * Math.cos(a)
        pt.y += 0.045 * Math.sin(a + j * 0.38)
        line(last, pt, 0.009, pre * 1.7)
        last = pt
      }
      for (let k = 0; k < 21; k++) {
        const a = k * 2.4 + f * 0.09,
          u = (f * 0.029 + k * 0.33) % 1
        const p = V(0.52 * Math.sin(a), 0.6 * Math.cos(a), 0.54 * Math.cos(a * 3))
          .multiplyScalar(1 - u)
          .add(hand)
        line(p, p.clone().lerp(hand, 0.083), 0.008 * pre, pre * 1.6)
      }
    }
    for (const { sweep, traceMesh, bolts, sparks, h, hit, fin, center } of events) {
      const t = f - h
      sweep.visible = t >= -3 && t < (fin ? 30 : 26)
      traceMesh.visible = t >= -5 && t < 11
      if (t < -5 || t > 32) continue
      sweep.material.uniforms.age.value = t * (h === 130 ? 0.84 : 1) + (fin ? 1.34 : 0.25)
      traceMesh.material.uniforms.age.value = t * 1.72 - 0.28
      const hot = clamp((t + 3) / 3) * Math.exp(-Math.max(0, t) * 0.214)
      if (hot > intensity) {
        intensity = hot
        focus = hit
        last = h
      }
      for (const [k, pts] of bolts.entries()) {
        const fade = clamp(1 - (t - 2) / (fin ? 23 : 14)) * (0.72 + 0.27 * Math.sin(k * 5 + f * 1.9))
        const stop = Math.min(45, Math.floor((t + 3) * 8) - k * 2)
        for (let j = Math.max(1, Math.floor((t - 3) * 3.2) + k * 3); j <= stop; j++) {
          line(pts[j - 1], pts[j], (0.016 - 0.0027 * k) * fade, fade * 1.8, fin || k === 0)
          if ((j + k) % 11 === 0) {
            const p = pts[j],
              q = p.clone().add(V(0.07, 0.13, -0.085))
            line(p, q, 0.009 * fade, fade, fin)
            line(q, q.clone().add(V(0.09, 0.04, 0.06)), 0.005 * fade, fade, fin)
          }
        }
      }
      if (!impact || t < 0) continue
      const centerHit = hit.clone()
      centerHit.x -= 0.24
      for (let j = 0; j < 12 && t < 5; j++) {
        const a = j * 2.4 + h,
          ray = V(-0.22, Math.sin(a), Math.cos(a)).normalize()
        const dist = (0.34 + 0.24 * Math.sin(j * 5.7)) * (fin ? 1.7 : 1)
        line(
          centerHit.clone().addScaledVector(ray, dist * t * 0.12),
          centerHit.clone().addScaledVector(ray, dist * (1 + t * 0.12)),
          0.022 * (1 - t / 5),
          1.68 * (1 - t / 5),
          true,
        )
      }
      for (const s of sparks) {
        const a = t - s.delay
        if (a < 0 || a > s.life) continue
        const pos = (u) =>
          s.src
            .clone()
            .addScaledVector(s.vel, u * 0.77)
            .addScaledVector(Y, -0.003 * u * u)
        const b = pos(a)
        if (b.y < 0) continue
        const life = 1 - a / s.life
        line(pos(a - 0.32 - 1.12 * life), b, s.width * life, 1.95 * life, fin || a < 3)
      }
      for (let j = 0; j < 82 && t < 15; j++) {
        const r = (fin ? 0.38 : 0.17) + t * (fin ? 0.165 : 0.063)
        const p = (a) => V(r * Math.cos(a), 0.018, center.z + 0.69 + r * Math.sin(a))
        if (Math.sin(j * 0.39 + t * 0.22) > -0.45)
          line(p(j / 13), p((j + 1) / 13), 0.012 * (1 - t / 15), 0.61 * (1 - t / 15), fin)
      }
    }
    for (const { mesh, start } of scars) {
      const t = f - start
      mesh.visible = impact && t >= 0 && t < (start < 157 ? 50 : 84)
      mesh.material.uniforms.alpha.value = clamp(((start < 157 ? 50 : 84) - t) / 23)
      mesh.material.uniforms.u.value = clamp((t + 1) / (start === 157 ? 1.6 : 5))
    }
    streaks.count = count
    streaks.instanceMatrix.needsUpdate = true
    if (streaks.instanceColor) streaks.instanceColor.needsUpdate = true
    const final = last === 158
    flare.position.copy(focus)
    flare.position.x -= 0.29
    flare.scale.setScalar(final ? 5.2 : 3.45)
    flare.material.opacity = intensity * (impact ? 1 : 0.25)
    light.position.copy(intensity > 0 ? focus : charge.position)
    light.position.x -= 0.48
    light.intensity = intensity * (final ? 13 : 6) + pre * 0.5
    light.color.setHex(final ? 0xa995ff : 0x226aff)
    pool.position.set(0, 0.011, focus.z - 0.38)
    pool.scale.setScalar(final ? 6 : 3.75)
    pool.material.opacity = intensity * 0.84
    pool.material.color.setHex(final ? 0x776eff : 0x164cff)
  }
  return {
    root,
    seek,
    dispose() {
      root.traverse((o) => {
        o.geometry?.dispose()
        o.material?.dispose()
        o.dispose?.()
      })
      flashTex.dispose()
    },
  }
}
