import {
  V,
  s,
  mix,
  PI,
  TAU,
  cos,
  sin,
  gate,
  material,
  mesh,
  grid,
  on,
  cast,
  burst,
  plume,
  rockRain,
  strokes,
  wave,
  lightDisc,
} from './kit.mjs'
import { swordMesh, metal } from './blade.mjs'
import { fissure } from './fire.mjs'
// Three different noise wavelengths bend each conductor. Its endpoints stay pinned between flickers.
function discharge(curves, ax, ay, az, bx, by, bz, w, g, t, seed, spike, depth = 1) {
  const len = Math.hypot(bx - ax, by - ay, bz - az)
  const cnt = Math.max(7, Math.min(88, Math.ceil(len * 10.5)))
  const phi = seed * 54.512 + t * 0.164 + 0.14 * sin(t * 0.6 + seed),
    k = g * (0.85 + 0.15 * sin(seed + t * 1.5))
  let X = ax,
    Y = ay,
    Z = az,
    h = w
  for (let i = 1; i <= cnt; i++) {
    const u = i / cnt,
      v = u * PI,
      envelope = sin(v) ** 0.66
    const a = 0.43 * seed + u * 9.7 + phi * 0.29,
      b = 0.83 * seed + u * 32 + phi * 0.54
    const l = 0.049 * len * spike * envelope,
      m = spike * 0.071 * envelope
    const dx = l * (sin(a + sin(2 * a)) + 0.43 * cos(b * 1.42)) + m * (cos(i * 16.9 + phi) + 0.52 * sin(i * 7.1 + seed))
    const dy = l * (cos(a * 1.18) + 0.4 * sin(b + 0.5)) + m * sin(i * 4.71 + phi)
    const dz = l * (sin(a * 0.86) + 0.51 * cos(b * 1.15)) + m * cos(i * 1.55 + seed * 2)
    const x = mix(ax, bx, u) + dx,
      y = Math.max(0.04, mix(ay, by, u) + dy),
      z = mix(az, bz, u) + dz
    const H =
      w *
      (depth > 0 ? (0.48 + 0.48 * sin(0.35 * i + seed) ** 2 + 0.137 * cos(seed + 3.4 * i)) * s(1, 0.83, u) : 0.08 + 0.91 * (1 - u))
    curves.line(X, Y, Z, x, y, z, h, H, 2.48 * k, 1.49 * k, 5.1 * k)
    if (depth && i % 11 === 4 && u < 0.87 && len > 1.14) {
      const p = seed * 0.8 + i * 0.51,
        dr = (0.32 + sin(p * 4.86) ** 2) * Math.min(1.82, len * 0.21)
      discharge(
        curves,
        x,
        y,
        z,
        x + 0.092 * (bx - ax) + cos(p) * dr,
        Math.max(0.044, y + dr * sin(p * 0.81) + (by - ay) * 0.142),
        z + sin(p) * dr,
        0.51 * w,
        g * 0.76,
        t,
        seed + i * 43,
        1.3,
        0,
      )
    }
    X = x
    Y = y
    Z = z
    h = H
  }
}
export function create(spec) {
  const ctx = cast(spec),
    { core, extra, tick, light, rand } = ctx
  const bolts = strokes(ctx, core, 15200, 10),
    tracers = strokes(ctx, extra, 5300, 9)
  const sword = mesh(core, swordMesh(true), metal([0.35, 0.2, 1.42]), 0, 'conductor')
  const a0 = V(),
    a1 = V(),
    up = V(0, 1, 0),
    d = V()
  function edge(x, f, span = 0) {
    const angle = mix(2.92, -0.98, s(12, 39, f)),
      travel = s(12, 43, f)
    x.set(
      -1.29 + travel * 1.55 + cos(angle) * span,
      1.26 - 0.41 * cos(angle) + 0.12 * span * sin(angle * 2.13),
      sin(angle) * span + 0.92 + 0.7 * travel,
    )
    return x
  }
  const bladeWake = mesh(
    core,
    grid(112, 10),
    material(
      `
  float v=U.y,u=U.x;
  float n=fb(vec2(u*1.81-time*1.42,v*.41));
  float w=band(v-.927,.016)+.23*band(v-.55,.059);
  rgb=vec3(.85,.51,2.4)*(.11+.47*n+.67*pow(v,3.))+vec3(2.34,1.85,4.61)*w;
  alpha=u*pow(sat(v),1.08)*smoothstep(0.,.19,n);
 `,
      {
        vert: `
  float a=frame-(1.-U.x)*15.;
  float b=mix(2.92,-.98,smoothstep(12.,39.,a));
  float r=.36+U.y*2.08,k=smoothstep(12.,43.,a);
  p=vec3(-1.29+1.55*k+cos(b)*r,1.26-.41*cos(b)+.12*r*sin(2.13*b),sin(b)*r+.92+.7*k);
 `,
      },
    ),
    7,
    'sword wake',
  )
  const pool = lightDisc(core, 5.1, [0.047, 0.021, 0.169], 2),
    last = lightDisc(core, 3.22, [0.69, 0.42, 1.9], 2)
  last.position.set(2.42, 0.034, -0.18)
  const fork = [
    [-2.71, 1.6],
    [-2.14, -0.4],
    [-1.73, -2.85],
    [1.31, -2.82],
    [2.92, -1.33],
    [3.43, 0.82],
  ]
  tick((f, t, args, miss) => {
    const mult = args.width ?? 1,
      calm = args.reduced ? 0.47 : 1
    const charge = gate(-12, 4, 30, 57, f),
      flash = gate(16, 28, 65, 112, f)
    const strike = gate(135, 149, 157, 181, f),
      follow = gate(91, 109, 132, 165, f)
    const surge = flash * (0.83 + 0.16 * sin(f * 0.3)),
      big = strike * (0.78 + 0.22 * cos(f * 0.47))
    edge(a0, f)
    edge(a1, f, 2.37)
    sword.position.copy(a1)
    d.subVectors(a0, a1)
    sword.scale.setScalar(d.length() * s(53, 31, f))
    sword.quaternion.setFromUnitVectors(up, d.normalize())
    sword.visible = f < 52
    on(bladeWake, gate(11, 25, 35, 50, f))
    on(pool, surge)
    on(last, miss ? 0.17 : big)
    light(0, a1.x, a1.y, a1.z, 1.41 * charge, 0.75 * charge, 4 * charge, 4.6)
    light(1, 0, 1.41, -0.23, 3.2 * surge + 0.48 * follow, 1.96 * surge + 0.3 * follow, 7.32 * surge + 1.18 * follow, 9.2)
    light(2, 2.46, 1.03, -0.14, 4.8 * big, 3.75 * big, 11.8 * big, 7)
    bolts.begin()
    tracers.begin()
    if (charge > 0.005) {
      for (let j = 0; j < 5; j++) {
        const r = j * 0.82
        discharge(bolts, a0.x, a0.y, a0.z, a1.x, a1.y, a1.z, 0.056 * mult, 0.58 * charge, f, r + 0.8, 1.31)
      }
      for (let j = 0; j < 4; j++) {
        const ph = j * 2.48 + t * 1.38
        discharge(
          bolts,
          a1.x,
          a1.y,
          a1.z,
          a1.x + 1.41 * cos(ph),
          0.062,
          a1.z + 1.13 * sin(ph),
          0.053 * mult,
          0.71 * charge,
          f,
          45 + j,
          1.5,
        )
      }
    }
    for (let j = 0; j < fork.length; j++) {
      const [x, z] = fork[j],
        start = 18 + (j % 3) * 5 + (j > 2 ? 4 : 0)
      const grow = s(start, start + 12, f),
        diss = s(113 - j * 3, 78 - j * 3, f),
        br = grow * diss * (0.76 + 0.24 * cos(0.22 * f + j * 5.33))
      if (br <= 0.008) continue
      const h = 6.13 + sin(j * 2.26) * 1.4
      discharge(
        bolts,
        x,
        0.03,
        z,
        x + 1.46 * sin(j * 2.01 + 0.18) * grow,
        0.09 + h * grow,
        z + 1.85 * sin(j - 0.5),
        0.154 * mult,
        br * 0.94,
        f,
        8.76 + j,
        1.33,
      )
      for (let l = 0; l < 6; l++) {
        const a = (l * TAU) / 6 + j * 1.732 + 0.041 * sin(t * 5.7)
        const r = grow * (1.91 + 0.73 * sin(j * 0.56 + 2.46 * l))
        discharge(tracers, x, 0.072, z, x + r * cos(a), 0.045, z + r * sin(a), 0.048 * mult, br * 0.74, f, 18.5 + j * 63 + l, 0.75)
      }
      if (j < 2 || (j > 2 && j < 5)) {
        const [X, Z] = fork[j + 1]
        discharge(bolts, x, 0.1, z, X, 1.27 * grow, Z, 0.112 * mult, br * 0.79, f, 71 + j, 1.4)
      }
    }
    if (flash > 0.01) {
      for (let j = 0; j < 4; j++) {
        let x = 0,
          y = 0,
          z = 0
        for (let i = 0; i <= 87; i++) {
          const v = i / 87,
            u = (j % 2 ? PI : 0) + v * PI * 0.91 - 0.17
          const r = 4.34 + 0.24 * sin(13 * v + t * 3 + j * 2) + 0.18 * cos(i * 5.55 + t * 11)
          const X = cos(u) * r,
            Y = 0.06 + sin(PI * v) * (0.49 + (j >> 1) * 1.06 + 0.217 * sin(i * 13 + f * 0.56 + j)),
            Z = sin(u) * r
          const pow = 0.71 * surge * sin(v * PI)
          if (i)
            bolts.line(x, y, z, X, Y, Z, (0.048 + 0.036 * sin(21 * v)) * mult, 0.055 * mult, 1.3 * pow, 0.869 * pow, 3.86 * pow)
          x = X
          y = Y
          z = Z
        }
      }
    }
    if (follow > 0.001) {
      const reach = -4.39 + 6.83 * s(87, 143, f)
      for (let j = 0; j < 3; j++) {
        const z = j * 0.37 - 0.54
        discharge(bolts, -4.44, 0.16, z, reach, 0.07, -0.19, 0.135 * mult, follow * (1 - j * 0.23), f, 29 * j + 14, 0.64)
      }
    }
    if (big > 0.001) {
      const x = 2.4,
        z = -0.17
      for (let j = 0; j < 4; j++)
        discharge(
          bolts,
          x,
          0.06,
          z,
          x + sin(j * 1.36) * 1.1 - 1,
          9.67,
          z + 0.514 * cos(j * 2.61),
          mult * (j === 0 ? 0.287 : 0.118),
          big * (j === 0 ? 2.4 : 0.75),
          f,
          129 + j * 1.33,
          1.1,
        )
      for (let j = 0; j < 13; j++)
        discharge(
          tracers,
          x,
          0.03,
          z,
          x + 3.54 * cos(j * 2.4),
          0.07 + 0.6 * sin(j) ** 2,
          z + 3.65 * sin(j * 2.4),
          0.079 * mult,
          big,
          f,
          332 + j,
          1.11,
        )
    }
    bolts.end()
    tracers.end()
  })
  for (const [j, [x, z]] of fork.entries()) {
    const st = 17 + j * 3
    burst(ctx, {
      start: st,
      duration: 23,
      center: [x, 0.07, z],
      count: 180,
      speed: 4.32,
      lift: 4.35,
      size: 0.019,
      gravity: 10,
      color: [1.04, 0.73, 2.32],
      life: 45,
    })
    rockRain(ctx, {
      start: st,
      duration: 17,
      count: 24,
      life: 74,
      center: [x, 0.04, z],
      base: 0.79,
      speed: 2,
      size: 0.166,
      gravity: 11,
      lift: 4.71,
      color: [0.39, 0.18, 0.92],
    })
  }
  wave(ctx, { start: 15, end: 62, size: 5.71, wind: 0.19, amp: 0.52, color: [1.03, 0.54, 2.36] })
  fissure(ctx, { start: 21, duration: 96, radius: 6.6, col: [0.84, 0.47, 2.11], branches: 8 })
  plume(ctx, { start: 25, count: 110, duration: 72, base: 2.38, lift: 1.21, life: 51, opacity: 0.28, color: [0.26, 0.137, 0.418] })
  const final = [2.41, 0.073, -0.17]
  rockRain(ctx, {
    start: 141,
    duration: 14,
    center: final,
    count: 99,
    size: 0.245,
    speed: 5.56,
    lift: 7.72,
    life: 60,
    gravity: 13,
    color: [0.37, 0.23, 0.71],
  })
  burst(ctx, {
    start: 142,
    duration: 14,
    life: 32,
    count: 653,
    center: final,
    base: 0.61,
    speed: 8.31,
    lift: 7.3,
    gravity: 14,
    color: [1.13, 0.72, 3.5],
    stretch: 0.006,
    size: 0.024,
  })
  const ring = wave(ctx, { start: 141, end: 183, size: 3.92, wind: 0.22, width: 0.06, amp: 0.52, color: [1.11, 0.68, 2.44] })
  ring.position.set(final[0], 0.037, final[2])
  return ctx.finish()
}
