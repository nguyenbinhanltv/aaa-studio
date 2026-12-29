import {
  T,
  s,
  gate,
  PI,
  TAU,
  cos,
  sin,
  V,
  material,
  mesh,
  on,
  cast,
  burst,
  particles,
  plume,
  wave,
  lightDisc,
  strokes,
  rockRain,
} from './kit.mjs'
import { furnace, fissure } from './fire.mjs'
import { swordMesh, metal } from './blade.mjs'
export function create(spec) {
  const ctx = cast(spec),
    { core, extra, tick, light, rand } = ctx
  // A fan of two independently aimed volleys, each blade and wake sharing one analytic trajectory.
  const n = 145,
    swarm = new T.InstancedMesh(swordMesh(), metal([0.165, 0.624, 1.97]), n)
  swarm.name = 'bladed fan'
  swarm.frustumCulled = false
  core.add(swarm)
  const trail = strokes(ctx, core, n * 11, 5),
    streaks = strokes(ctx, extra, 3900, 9)
  const anchor = new T.Object3D(),
    tangent = V(),
    back = V(),
    pos = V(),
    prev = V(),
    up = V(0, 1, 0)
  const seeds = Array.from({ length: n }, (_, j) => {
    const side = j % 5 === 3 ? -1 : 1,
      x = side * (5.5 + rand() * 5.25),
      z = (rand() - 0.5) * 9.8,
      y = 3.56 + 4.2 * rand(),
      end = 17 + rand() * 87
    return {
      x,
      y,
      z,
      side,
      destX: (rand() - 0.65) * 1.97,
      destZ: (rand() - 0.5) * 1.96,
      len: 0.72 + rand() ** 2 * 1.54,
      twist: rand() * 3,
      end,
      span: 23 + rand() * 17,
      sway: rand() * 1.9 + 0.8,
    }
  })
  function point(v, row, t, spread) {
    const a = 1 - t,
      k = t * (1 - t),
      q = t * PI
    return v.set(
      row.destX + a * row.x + row.side * 1.51 * k + row.side * 1.44 * Math.sin(a * 3.47 + row.twist * 0.77) * a,
      0.045 + row.y * a + k * row.sway * (row.side === 1 ? 1.05 : 2),
      row.destZ + row.z * spread * a + sin(q) * cos(row.twist * 2) * 2.34,
    )
  }
  tick((f, t, args) => {
    trail.begin()
    streaks.begin()
    let count = 0
    for (let j = 0; j < (args.lite ? 89 : n); j++) {
      const row = seeds[j],
        u = (f - row.end) / row.span + 1
      if (u < -0.6 || u > 1.18) continue
      const z = Math.min(1.09, u),
        fade = s(1.16, 1, u),
        size = row.len * fade
      const spread = args.width ?? 1
      point(pos, row, z, spread)
      point(back, row, z - 0.014, spread)
      tangent.subVectors(back, pos).normalize()
      anchor.position.copy(pos)
      anchor.quaternion.setFromUnitVectors(up, tangent)
      anchor.rotateY(row.twist + 0.24 * t)
      anchor.scale.set(size * 0.87, size, size * 0.99)
      anchor.updateMatrix()
      swarm.setMatrixAt(count++, anchor.matrix)
      prev.copy(pos)
      for (let i = 1; i <= 10; i++) {
        const a = (i - 1) / 10,
          src = z - i * 0.046
        point(back, row, src, spread)
        const w = (1 - a) * 0.099 * size,
          bright = (1 - a) * fade * fade
        trail.line(prev.x, prev.y, prev.z, back.x, back.y, back.z, w, w * 0.91, 0.116 * bright, 0.415 * bright, 1.84 * bright)
        if (i < 9) {
          const v = 0.062 * size
          streaks.line(
            prev.x,
            prev.y + v,
            prev.z,
            back.x,
            back.y + v,
            back.z,
            w * 0.21,
            w * 0.23,
            0.32 * bright,
            0.71 * bright,
            1.08 * bright,
          )
        }
        prev.copy(back)
      }
    }
    swarm.count = count
    swarm.visible = count > 0
    swarm.instanceMatrix.needsUpdate = true
    trail.end()
    streaks.end()
  })
  particles(
    ctx,
    extra,
    2700,
    (r) => ({
      p: [r(), r(), r()],
      start: -42 + 64 * r(),
      life: 26 + 28 * r(),
      size: 0.009 + 0.013 * r(),
      color: [0.12, 0.46, 1.84],
      stretch: 0.016,
    }),
    {
      motion: `float a=TAU*part0.x+u*3.51;float R=4.7+1.3*part0.z;
 pos=vec3(-2.2+R*cos(a),5.84-.97*sin(a)+part0.y*1.87-1.1*u,-.51+.48*R*sin(a));
 vel=vec3(-R*sin(a),-.97*cos(a),.48*R*cos(a));gain*=1.-smoothstep(24.,67.,frame);`,
      start: 0,
      stop: 67,
    },
  )
  // A three-part sun blade gathers in the quiet between the two casts.
  const main = mesh(core, swordMesh(), metal([2.65, 0.61, 0.042], true), 1, 'split sun blade')
  const facets = strokes(ctx, core, 1400, 9)
  const hold = strokes(ctx, extra, 2000, 10)
  const g = lightDisc(core, 3.2, [0.25, 0.58, 1.58])
  const g2 = lightDisc(core, 3.87, [3.1, 0.84, 0.055])
  tick((f, t, args, miss) => {
    const open = s(108, 149, f),
      fall = Math.pow(s(163, 213, f), 2.3)
    const y = 2.06 + 0.48 * open + 0.56 * s(155, 182, f) - 3.74 * fall
    const tail = s(246, 230, f)
    const sc = (0.019 + 0.981 * open) * 4.58 * s(253, 233, f)
    main.position.set(0, y, 0)
    main.scale.set(sc * 1.38, sc, sc)
    main.rotation.set(0, (1 - open) * 3.87 - 0.14 + fall * 0.44, -0.05 + 0.044 * fall)
    main.material.uniforms.aux.value.x = (1 - open) * 0.214
    main.visible = f > 112 && tail > 0.01
    const blue = gate(13, 29, 95, 116, f),
      gold = gate(109, 164, 214, 248, f),
      impact = miss ? 0 : gate(202, 214, 227, 250, f)
    on(g, 0.48 * blue)
    on(g2, 0.16 * gold + 0.58 * impact)
    light(0, -0.59, 0.71, 0.12, 0.97 * blue + 5.7 * impact, 2.12 * blue + 1.43 * impact, 7.4 * blue + 0.25 * impact, 7.23)
    light(1, 0, y + 1.22, 0, 4.4 * gold, 1.6 * gold, 0.15 * gold, 7.4)
    light(2, -3, 1.26, 0, 0.77 * blue, 1.39 * blue, 3.8 * blue, 5)
    facets.begin()
    hold.begin()
    if (f > 107 && f < 246) {
      for (let j = 0; j < 16; j++) {
        const h = gate(106 + (j % 4) * 4, 134, 151, 185 - (j % 4) * 5, f)
        const A = t * (1.62 + 0.17 * (j % 4)) + j * 2.05
        for (let i = 0; i <= 76; i++) {
          const v = i / 76,
            u = TAU * v * 0.67
          const r = (0.23 + 2.72 * h) * (0.69 + 0.32 * sin(PI * v)) * (0.86 + 0.17 * cos(j * 7 + u))
          const X = r * cos(A + u),
            Y = 3.95 + (v - 0.47) * 1.52 + 0.48 * cos(A + u) + 0.24 * sin(j * 7),
            Z = r * 0.71 * sin(A + u)
          const k = sin(PI * v) * h
          if (i) facets.line(prev.x, prev.y, prev.z, X, Y, Z, 0.053 * k, 0.054 * k, 4 * k, 1.53 * k, 0.14 * k)
          prev.set(X, Y, Z)
        }
      }
      for (let j = 0; j < 12; j++) {
        let v = 0.01 + sin(t * 8 + j) * 0.08
        for (let i = 0; i <= 24; i++) {
          const a = j * 1.4 + t * 3.68 + i * 0.117,
            h = i / 24
          const r = 0.14 + 0.114 * sin(j + t * 4.3) + 0.058 * cos(i * 16.2 + t * 4)
          const x = cos(a) * r - 0.065 * h,
            z = sin(a) * r,
            Y = y + h * sc * 0.76
          const w = 0.039 * tail * open
          if (i) hold.line(prev.x, prev.y, prev.z, x, Y, z, w, w, 1.61, 0.43, 0.03)
          prev.set(x, Y, z)
        }
      }
    }
    hold.end()
    facets.end()
  })
  particles(
    ctx,
    extra,
    4200,
    (r) => ({
      p: [r(), r(), r()],
      v: [0, 0, 0],
      start: 4 + r() * 94 - 26,
      life: 17 + r() * 19,
      stretch: 0.009,
      size: 0.006 + r() * 0.018,
      color: [0.24, 0.64, 1.98],
    }),
    {
      motion: `float h=1.-u;pos=vec3((.49+part0.x)*7.6*h-1.38+part0.y,6.8*h,(part0.z-.5)*(3.+8.*h));vel=vec3(-8.,-6.,0.);`,
      start: 0,
      stop: 114,
    },
  )
  for (let i = 0; i < 4; i++) {
    const st = 22 + 20 * i
    wave(ctx, {
      start: st,
      end: st + 35,
      from: 0.41,
      size: 2.8 + rand(),
      color: [0.28, 0.86, 2.2],
      width: 0.042,
      wind: 0.16,
      amp: 0.65,
    })
    burst(ctx, {
      start: st,
      duration: 19,
      count: 596,
      life: 29,
      base: 1.01,
      speed: 8.1,
      lift: 5.18,
      size: 0.018,
      stretch: 0.008,
      color: [0.22, 0.68, 2.4],
    })
  }
  rockRain(ctx, {
    start: 22,
    duration: 74,
    count: 144,
    size: 0.159,
    speed: 4.57,
    lift: 6.25,
    gravity: 17,
    life: 51,
    color: [0.17, 0.48, 1.18],
  })
  plume(ctx, {
    start: 20,
    duration: 68,
    count: 106,
    life: 40,
    size: 0.91,
    lift: 1.68,
    base: 0.41,
    speed: 4.15,
    opacity: 0.35,
    color: [0.133, 0.28, 0.46],
  })
  particles(
    ctx,
    extra,
    2400,
    (r) => ({
      p: [r(), r(), r()],
      start: 99 + 91 * r(),
      life: 14 + 37 * r(),
      size: 0.009 + 0.018 * r(),
      color: [2.97, 1.17, 0.15],
      stretch: 0.003,
    }),
    {
      motion: `float phi=part0.x*TAU+u*4.;float len=part0.y*3.95*(1.-u);pos=vec3(len*cos(phi),2.11+part0.z*4.3-3.54*smoothstep(169.,213.,frame),len*sin(phi));vel=vec3(-3.*sin(phi),-4.,3.*cos(phi));`,
      start: 100,
      stop: 240,
    },
  )
  furnace(ctx, { start: 204, end: 252, height: 2.14, max: 3.23 })
  fissure(ctx, { start: 205, duration: 61, radius: 6.75, branches: 6, scale: 1.17 })
  wave(ctx, { start: 205, end: 246, amp: 0.54, size: 6.66, from: 0.1, color: [2.6, 0.52, 0.034], width: 0.051, wind: 0.2 })
  burst(ctx, {
    start: 205,
    duration: 6,
    count: 1248,
    base: 0.37,
    life: 48,
    lift: 7,
    speed: 10.1,
    gravity: 12,
    size: 0.018,
    stretch: 0.01,
    color: [4, 1.21, 0.09],
  })
  for (const dir of [0.29, 2.85])
    rockRain(ctx, { start: 204, duration: 18, count: 68, size: 0.223, lift: 8.4, speed: 7.25, direction: dir, span: 0.998 })
  return ctx.finish()
}
