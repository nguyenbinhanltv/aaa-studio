import { T, PI, TAU, cos, sin, pow, mix, clamp, s, material, mesh, plane, disc, on, value } from './core.mjs'
export * from './core.mjs'

// A camera-facing streak is still a moving point in 3D. Particles use metres, velocity in m/s, and age in frames.
export function particles(
  ctx,
  parent,
  count,
  spawn,
  { order = 10, mode = 'add', shape = 'spark', motion = '', start = 0, stop = 9999, slot = 'particles' } = {},
) {
  const rand = ctx.rand
  const g = new T.InstancedBufferGeometry()
  g.copy(plane(2))
  g.instanceCount = count
  const arr = Array.from({ length: 4 }, () => new Float32Array(4 * count))
  for (let i = 0; i < count; i++) {
    const {
      p = [0, 0, 0],
      v = [0, 0, 0],
      start: b = 0,
      life = 60,
      color = [1, 1, 1],
      size = 0.05,
      gravity = 0,
      drag = 0,
      stretch = 0,
      seed = rand(),
    } = spawn(rand, i)
    arr[0].set([...p, b], 4 * i)
    arr[1].set([...v, life], 4 * i)
    arr[2].set([size, gravity, drag, stretch], 4 * i)
    arr[3].set([...color, seed], 4 * i)
  }
  arr.forEach((ar, i) => g.setAttribute('part' + i, new T.InstancedBufferAttribute(ar, 4)))
  const header = `
 #ifdef VERTEX_FX
 attribute vec4 part0,part1,part2,part3;
 #endif
 varying vec4 pointColor;varying float ageN;varying float fade;
 `
  const vert = `
 float df=frame-part0.w;
 float age=df/60.;float u=sat(df/part1.w);ageN=u;
 if(df<0.||u>=1.||part3.a>detail){gl_Position=vec4(3.,3.,3.,1.);return;}
 float rand=part3.a;
 float k=part2.z;
 float d=k<.0001?age:(1.-exp(-age*k))/k;
 vec3 pos=part0.xyz+part1.xyz*d;
 pos.y-=.5*part2.y*age*age;
 vec3 vel=part1.xyz*exp(-k*age)-vec3(0.,part2.y*age,0.);
 float sz=part2.x*(1.-.47*u);
 float gain=smoothstep(0.,.052,u)*(1.-smoothstep(.48,1.,u));
 {${motion}}
 if(pos.y<-.008||gain<=0.){gl_Position=vec4(3.,3.,3.,1.);return;}
 mat3 mv=mat3(viewMatrix*modelMatrix);
 vec2 tv=(mv*vel).xy;
 vec2 dir=normalize(tv+vec2(.00001,.00001)),right=vec2(dir.y,-dir.x);
 vec2 offset=right*p.x*sz+dir*p.y*(sz+min(16.*sz,part2.w*length(tv)));
 p=pos+vec3(dot(mv[0].xy,offset),dot(mv[1].xy,offset),dot(mv[2].xy,offset))/max(.01,dot(mv[1],mv[1]));
 pointColor=part3;fade=gain;
 `
  const body = {
    spark: `float d=dot(q,q);alpha=fade*sat(1.-d);rgb=pointColor.rgb*(.39+exp(-d*5.)*1.84);`,
    drop: `float d=dot(q,q);float edge=smoothstep(.2,.9,d);alpha=fade*(1.-smoothstep(.62,1.,d))*(.44+edge*.52);rgb=pointColor.rgb*(.28+.79*edge+2.7*gauss(length(q-vec2(-.31,.28)),.39));`,
    glow: `float d=dot(q,q);alpha=fade*exp(-d*5.);rgb=pointColor.rgb;`,
    cloud: `float n=fb(rot(q*.16,pointColor.a*8.+ageN*.43)+pointColor.a+vec2(.0,-time*.051));float m=fb(q*.38+vec2(pointColor.a,ageN*.23));
    float d=length(q);float l=.57+.78*(n-.54)+.23*(m-.5);
    alpha=(1.-smoothstep(.04,.86,d))*(1.-smoothstep(l-.32,l+.19,d))*fade*smoothstep(.006,.56,W.y);
    rgb=pointColor.rgb*(.37+n*.88);`,
  }[shape]
  const o = mesh(parent, g, material('vec2 q=U*2.-1.;' + body, { header, vert, mode, side: T.FrontSide }), order, slot)
  ctx.tick((f, t, args) => {
    o.visible = f >= start && f < stop
    g.instanceCount = args.lite ? Math.floor(0.48 * count) : count
  })
  return o
}
export function burst(
  ctx,
  {
    start = 0,
    duration = 5,
    life = 40,
    count = 480,
    speed = 7,
    lift = 8,
    base = 0.15,
    center = [0, 0.05, 0],
    size = 0.024,
    gravity = 14,
    drag = 1.2,
    color = [3, 1, 0.2],
    stretch = 0.004,
    shape = 'spark',
    parent = ctx.extra,
    mode = 'add',
    order = 12,
    dir = 0,
    span = TAU,
  } = {},
) {
  return particles(
    ctx,
    parent,
    count,
    (r, i) => {
      const a = dir + (r() - 0.5) * span,
        v = speed * (0.26 + 0.74 * r()),
        R = base * Math.sqrt(r()),
        b = lift * (0.11 + r() ** 1.4),
        c = 0.46 + r() * 0.83
      return {
        start: start + r() * duration,
        life: life * (0.43 + r() * 0.69),
        p: [center[0] + R * cos(a), center[1] + r() * 0.12, center[2] + R * sin(a)],
        v: [v * cos(a), b, v * sin(a)],
        size: size * (0.3 + pow(r(), 3) * 1.2),
        gravity,
        drag,
        color: color.map((k) => k * c),
        stretch,
      }
    },
    { shape, mode, order, start: start - 1, stop: start + duration + life * 1.2 },
  )
}
export function plume(
  ctx,
  {
    start = 0,
    duration = 18,
    life = 67,
    count = 80,
    center = [0, 0.12, 0],
    size = 1.4,
    color = [0.24, 0.18, 0.14],
    base = 0.65,
    speed = 6,
    lift = 1,
    opacity = 0.43,
    mode = 'alpha',
    order = 6,
  } = {},
) {
  const o = particles(
    ctx,
    ctx.extra,
    count,
    (r) => {
      const a = TAU * r(),
        b = base * (0.4 + r()),
        vel = speed * (0.4 + 0.61 * r()),
        c = r() * 0.75 + 0.38
      return {
        p: [center[0] + cos(a) * b, center[1] + 0.25 * r(), center[2] + sin(a) * b],
        v: [cos(a) * vel, lift * (0.36 + r() * 0.85), sin(a) * vel],
        size: size * (0.74 + 0.9 * r()),
        start: start + r() * duration,
        life: life * (0.75 + 0.39 * r()),
        color: color.map((x) => x * c),
        drag: 1.48,
      }
    },
    { motion: 'sz*=.34+1.96*u;', shape: 'cloud', mode, start, stop: start + duration + 1.18 * life, order },
  )
  o.material.uniforms.opacity.value = opacity
  return o
}
export function lightDisc(parent, r, color, order = 1) {
  const o = disc(parent, r, `rgb=tint.rgb;alpha=pow(1.-smoothstep(.0,1.,r),2.)*(.62+.62*fb(q*.82));`, {}, 0.01, order)
  o.material.uniforms.tint.value.set(...color, 1)
  return o
}
export function wave(
  ctx,
  {
    parent = ctx.core,
    start = 0,
    end = 60,
    size = 5,
    from = 0.22,
    y = 0.035,
    color = [2, 0.76, 0.23],
    width = 0.04,
    wind = 0.07,
    amp = 1,
    order = 5,
    tilt = 0,
    decay = 0.5,
    lean = 0,
  } = {},
) {
  const o = disc(
    parent,
    1,
    `
 float z=aux.z;
 float n=fb(q*.33+vec2(z*.11,-z*.052));
 float n1=fb(q*.93+warp(q*.64)*.085-z*.024);
 float d=r-.838+aux.y*(n-.5+.4*(n1-.5));
 float w=aux.x*(1.+.77*n1);
 float k=band(d,w*.23)*1.24+gauss(d,w)*.41+band(d,w*3.)*.12;
 k+=smoothstep(.46,.73,n1)*.74*gauss(d+w*1.3,w*1.4);
 rgb=tint.rgb*k*(.4+n1);alpha=smoothstep(.0,.1,r)*(1.-smoothstep(.92,1.,r));`,
    {},
    y,
    order,
  )
  o.rotation.set(-PI / 2 + tilt, lean, 0)
  o.material.uniforms.tint.value.set(...color, 1)
  ctx.tick((f) => {
    const q = clamp((f - start) / (end - start)),
      k = 1 - (1 - q) ** 2
    on(o, amp * s(0, 0.059, q) * s(1, decay, q))
    o.scale.setScalar(mix(from, size, k) / 0.84)
    o.material.uniforms.aux.value.set(width * (1.31 - 0.78 * k), wind, q, 0)
  })
  return o
}
export function rockRain(
  ctx,
  {
    start = 0,
    duration = 20,
    count = 64,
    life = 62,
    center = [0, 0, 0],
    base = 0.45,
    speed = 4,
    lift = 8,
    size = 0.16,
    gravity = 15,
    color = [0.62, 0.24, 0.05],
    levitate = 0,
    direction = 0,
    span = TAU,
    scatter = 0,
  } = {},
) {
  const r = ctx.rand,
    part = []
  for (let i = 0; i < count; i++) {
    const a = direction + (r() - 0.5) * span,
      rv = speed * (0.23 + r() * 0.78),
      R = base * (0.38 + r() * 0.7)
    part.push([
      start + duration * r(),
      life * (0.67 + r() * 0.41),
      center[0] + R * cos(a) + (r() - 0.5) * scatter,
      center[2] + R * sin(a),
      cos(a) * rv,
      sin(a) * rv,
      lift * (0.32 + r() * 0.8),
      size * (0.16 + r() ** 3 * 1.12),
      r() * 4,
      r() * 7,
      r() - 0.5,
    ])
  }
  const mat = material(
    `
 vec3 n=faceN();
 float l=max(0.,dot(n,normalize(vec3(-.42,.83,.3))));
 float b=sat(dot(n,normalize(vec3(0.,1.,0.)-P)));
 float rim=edgeLight(n);
 float d=fb3(W*.9);
 rgb=(vec3(.026,.032,.043)*(.27+.86*l)+tint.rgb*(.23*b*b+.34*rim)*aux.x)*(.48+d*.86);
 `,
    { mode: 'solid', side: T.FrontSide },
  )
  mat.uniforms.tint.value.set(...color, 1)
  const o = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), mat, count)
  o.frustumCulled = false
  o.name = 'ballistic shale'
  ctx.extra.add(o)
  const tmp = new T.Object3D()
  ctx.tick((f, t, args) => {
    let n = 0
    for (let i = 0; i < (args.lite ? Math.ceil(count * 0.55) : count); i++) {
      const [b, life0, x, z, vx, vz, vy, k, spin, w, stretch] = part[i],
        a = (f - b) / 60,
        h = (f - b) / life0
      if (h < 0 || h >= 1) continue
      let y = center[1] + vy * a - 0.5 * gravity * a * a + levitate * s(0, 0.8, h)
      if (y < -0.1) continue
      let d = (1 - Math.exp(-a * 1.3)) / 1.3
      const rad = k * (s(0, 0.054, h) * s(1, 0.74, h))
      tmp.position.set(x + vx * d, y, z + vz * d)
      tmp.scale.set(rad * (1.27 + stretch), rad * 0.84, rad)
      tmp.rotation.set(w + spin * a, w * a * 0.85, spin - w * a * 0.65)
      tmp.updateMatrix()
      o.setMatrixAt(n++, tmp.matrix)
    }
    o.count = n
    o.visible = n > 0
    if (n) o.instanceMatrix.needsUpdate = true
    mat.uniforms.aux.value.x = 0.54 + 0.46 * s(1, 0.13, (f - start) / (duration + life))
  })
  return o
}
// Camera-facing line segments with a smooth optical core. Kept in one buffer even for a branching electric tree.
export function strokes(ctx, parent, capacity, order = 14) {
  const g = new T.BufferGeometry(),
    n = capacity * 4
  const pos = new Float32Array(n * 3),
    dir = new Float32Array(n * 3),
    col = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    ww = new Float32Array(n)
  const idx = new Uint32Array(capacity * 6)
  for (let i = 0; i < capacity; i++) {
    const j = i * 4
    idx.set([j, j + 1, j + 2, j + 1, j + 3, j + 2], 6 * i)
    uv.set([0, 0, 0, 1, 1, 0, 1, 1], 8 * i)
  }
  for (const [k, b, z] of [
    ['position', pos, 3],
    ['dirAttr', dir, 3],
    ['hueAttr', col, 3],
    ['widthAttr', ww, 1],
    ['uv', uv, 2],
  ])
    g.setAttribute(k, new T.BufferAttribute(b, z).setUsage(T.DynamicDrawUsage))
  g.setIndex(new T.BufferAttribute(idx, 1))
  const o = mesh(
    parent,
    g,
    material(
      `
 float d=abs(U.y-.5)*2.;
 rgb=tone*(.90*gauss(d,.116)+.30*band(d,.26)+.039*gauss(d,.66));
 alpha=(1.-smoothstep(.88,1.,d));
 `,
      {
        header: `
 #ifdef VERTEX_FX
 attribute vec3 dirAttr,hueAttr;attribute float widthAttr;
 #endif
 varying vec3 tone;`,
        vert: `vec3 rel=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-p;
 vec3 ax=normalize(cross(dirAttr,rel)+vec3(1.e-8));
 p+=(ax*(uv.y*2.-1.)+normalize(dirAttr+vec3(.000001))*(uv.x-.5)*.255)*widthAttr;tone=hueAttr;`,
      },
    ),
    order,
    'filaments',
  )
  let count = 0
  function line(x, y, z, X, Y, Z, w, h, r, b, c) {
    if (count >= capacity) return
    const j = count++ * 4
    for (let i = j; i < j + 4; i++) {
      const k = i * 3,
        l = i < j + 2
      pos[k] = l ? x : X
      pos[k + 1] = l ? y : Y
      pos[k + 2] = l ? z : Z
      dir[k] = X - x
      dir[k + 1] = Y - y
      dir[k + 2] = Z - z
      col[k] = r
      col[k + 1] = b
      col[k + 2] = c
      ww[i] = l ? w : h
    }
  }
  function begin() {
    count = 0
  }
  function end() {
    o.visible = count > 0
    g.setDrawRange(0, count * 6)
    for (const a of [g.attributes.position, g.attributes.dirAttr, g.attributes.hueAttr, g.attributes.widthAttr]) {
      a.clearUpdateRanges()
      if (count) a.addUpdateRange(0, count * 4 * a.itemSize)
      a.needsUpdate = true
    }
  }
  return { line, begin, end, o }
}
