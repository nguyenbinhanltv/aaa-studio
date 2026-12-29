import {
  T,
  s,
  gate,
  PI,
  cos,
  sin,
  material,
  mesh,
  grid,
  disc,
  on,
  fxUniform,
  cast,
  burst,
  particles,
  plume,
  wave,
  rockRain,
  lightDisc,
  strokes,
} from './kit.mjs'
import { furnace, fissure } from './fire.mjs'
export function create(spec) {
  const ctx = cast(spec),
    { core, extra, tick, light, rand } = ctx
  const beam = mesh(
    core,
    grid(88, 98),
    material(
      `
  float t=time;
  vec2 v=vec2(U.x,U.y*1.6);
  vec2 q=v+vec2(.1*fb(v*2.+vec2(.1,t*.55)),t*.8);
  float n=fb(vec2(q.x*2.,q.y*.38));
  float n1=fb(vec2(q.x*3.6,q.y*.8));
  float rim=edgeLight(faceN());
  float cord=pow(n,2.)*.87+.36*n1;
  rgb=mix(vec3(.54,.064,1.2),vec3(3.7,1.86,5.),smoothstep(.08,.64,cord))*(.83+.77*rim);
  rgb+=vec3(1.5,.95,.43)*band(n-.55,.042);
  alpha=.62+cord*.58;
 `,
      {
        vert: `
  float ang=U.x*TAU;float h=U.y;
  vec3 d=vec3(cos(ang),0.,sin(ang));
  float a=fb3(d*.22+vec3(0.,h*.74+time*.56,0.));
  float b=fb3(d*.34+vec3(0.,h*3.+time*1.4,0.));
  float r=.125+.44*a*b+.39*exp(-h*36.);
  p=d*r*aux.x;p.y=h*13.;p.x+=.19*(b-.5);p.z+=.18*(a-.5);
 `,
        side: T.FrontSide,
      },
    ),
    5,
    'luminous core',
  )
  const forms = []
  for (let i = 0; i < 2; i++) {
    const o = mesh(
      core,
      grid(56, 118),
      material(
        `
    vec2 v=vec2(U.x*.49,U.y*1.68);
    vec2 q=v+vec2(.04,time*.61);
    float n=fb(q+warp(q*2.6)*.13);
    float fine=fb(v*vec2(5.,2.)+warp(v*2.8+time*.35)*.18+vec2(.0,time));
    float a=abs(U.x-.5)*2.;
    float edge=band(U.x-.971,.019)+band(U.x-.034,.012);
    float ribbon=band(n-.43,.024);
    float hz=pow(fine,2.)*.96;
    float hot=smoothstep(.44,.91,U.x+(.46*n-.3));
    vec3 gold=vec3(2.6,.79,.061);
    vec3 purple=vec3(.54,.043,1.76);
    rgb=mix(purple,gold,hot)*(.083+.53*hz+.44*ribbon+.73*edge);
    rgb+=vec3(1.7,.51,.044)*ribbon*.36;
    alpha=smoothstep(.19,.62,n+.18*fine)*(.67+.33*a);
  `,
        {
          vert: `
    float v=U.y,u=U.x;
    float a=aux.y+v*(8.1-1.7*sin(v*5.))+u*1.53-time*2.6;
    float n=fb(vec2(u*.27,2.*v+time*.74));
    float r=(.39+u*(.88+v*1.85)+n*.39+sin(v*17.+time*4.)*.12)*aux.x;
    vec3 d=vec3(cos(a),0.,sin(a));
    p=d*r;p.y=v*12.+.27*sin(u*TAU+aux.y);
    p.x+=.19*sin(p.y*.79-time*3.5);
  `,
        },
      ),
      3,
      'folded prism',
    )
    forms.push(o)
  }
  const ring = disc(
    core,
    6.7,
    `
 float v=aux.x;
 float noise=fb(q*.74+time*.056);
 float boundary=v+.09*(noise-.5)+.023*(fb(q*3.-time*.16)-.5);
 float inside=boundary-r;if(inside<-.02)discard;
 vec2 u=vec2(a*.61,r*2.3+time*.97);
 float striation=pow(fb(u+warp(u*1.84)*.08),2.);
 float z=.11+striation*.55+.24*band(inside,.082)+1.32*band(inside,.007);
 rgb=mix(vec3(.44,.026,.88),vec3(1.43,.43,2.9),sat(striation*1.7))*z;
 alpha=smoothstep(-.02,.005,inside)*(.34+noise*.72)*smoothstep(.0,.18,r);
 `,
    {},
    0.008,
    2,
  )
  const lamp = lightDisc(core, 3.3, [3.8, 1.65, 2.2], 4)
  // Thin, curving electric seams orbit independently of the main column.
  const arcs = strokes(ctx, core, 1000, 9)
  tick((f, t, args, miss) => {
    const k = s(106, 89, f),
      r = (1 + 0.12 * sin(t * 15) + 0.08 * sin(t * 25)) * k
    const A = args.width ?? 1
    on(beam, k * 0.76)
    fxUniform(beam).aux.value.x = r * A
    for (let i = 0; i < 2; i++) {
      on(forms[i], k)
      fxUniform(forms[i]).aux.value.set(r * A, i * PI, 0, 0)
    }
    on(ring, k * 0.41)
    fxUniform(ring).aux.value.x = 0.055 + 0.74 * (1 - s(0, 103, f))
    const blast = gate(100, 111, 123, 216, f)
    on(lamp, 0.19 * k + 0.18 * blast)
    light(0, 0, 0.87, 0, 3.8 * k + 8 * blast, 0.52 * k + 1.51 * blast, 5.9 * k + 0.16 * blast, 7.7)
    light(1, 0.31, 2.77, 0, 3 * k + blast * 5, 1.1 * k + blast * 1.6, 3 * k + 0.067 * blast, 9)
    light(2, -1.6, 1.1, 0.2, 1.78 * k + blast * 2.8, 0.3 * k + blast * 0.75, 2 * k, 6)
    arcs.begin()
    if (k > 0)
      for (let j = 0; j < 7; j++) {
        let X = 0,
          Y = 0,
          Z = 0
        const phase = j * 4.17 + t * (1.14 + (j % 4)) * 0.72
        const m = (0.43 + 0.31 * sin(t * 16 + j)) * (j % 3 === 0 ? 1 : 0.44) * k
        for (let i = 0; i <= 58; i++) {
          const y = i * 0.16,
            a = phase + 0.61 * y + 0.108 * sin(i * 22.6 + j + t * 17) + 0.085 * cos(i * 6.615 + t * 14)
          const R =
            (0.18 +
              ((0.43 * j) % 1.17) +
              0.05 * y +
              0.074 * sin(i * (2.21 + j) + t * 8 + phase) +
              0.16 * sin(y * 2.61 + t * 7 + phase)) *
            r *
            A
          const x = cos(a) * R,
            z = sin(a) * R
          if (i) arcs.line(X, Y, Z, x, y, z, 0.05, 0.054, 3.6 * m, 1.6 * m, 6.7 * m)
          X = x
          Y = y
          Z = z
        }
      }
    arcs.end()
  })
  particles(
    ctx,
    extra,
    2100,
    (r) => ({
      p: [0, 0, 0],
      start: r() * 95 - 32,
      life: 24 + r() * 34,
      v: [0, 0, 0],
      size: 0.006 + r() * 0.028,
      stretch: 0.004,
      color: r() > 0.46 ? [4.1, 1.25, 0.22] : [2, 0.66, 3.77],
    }),
    {
      start: 0,
      stop: 106,
      motion: `
  float a=rand*51.+u*4.3;
  float r=(.18+rand*2.)*(1.-u*.55);
  pos=vec3(r*cos(a),9.*(1.-u),r*sin(a));vel=vec3(-r*sin(a)*4.,-12.,r*cos(a)*4.);
  gain*=1.-smoothstep(82.,105.,frame);`,
    },
  )
  burst(ctx, {
    start: -36,
    duration: 120,
    life: 43,
    count: 1550,
    speed: 6,
    lift: 6.5,
    gravity: 17,
    size: 0.032,
    color: [4, 1.7, 0.28],
  })
  burst(ctx, { start: 33, duration: 65, count: 760, life: 32, speed: 3.2, lift: 4, gravity: 8, size: 0.025, color: [1.3, 0.35, 3] })
  rockRain(ctx, {
    start: 0,
    duration: 68,
    count: 83,
    life: 48,
    speed: 2.3,
    size: 0.118,
    gravity: 13,
    lift: 4.7,
    color: [0.7, 0.22, 1.1],
  })
  plume(ctx, {
    start: 0,
    duration: 60,
    life: 59,
    base: 3.1,
    count: 95,
    lift: 0.6,
    size: 0.81,
    speed: 6.3,
    color: [0.21, 0.115, 0.087],
    opacity: 0.28,
  })
  wave(ctx, { start: 0, end: 83, size: 6, from: 3.45, amp: 0.22, width: 0.022, color: [0.77, 0.28, 2.05] })
  // Local dip at the transition, no whole-frame strobe.
  furnace(ctx, { start: 104, max: 3.31, height: 4.02 })
  fissure(ctx, { start: 80, duration: 146, radius: 5.76 })
  wave(ctx, { start: 102, end: 160, size: 7.5, from: 0.39, amp: 0.51, width: 0.043, color: [3.2, 1.26, 0.22] })
  wave(ctx, { start: 113, end: 200, size: 6.7, from: 1, amp: 0.8, width: 0.027, color: [1.89, 0.49, 0.046], wind: 0.17 })
  burst(ctx, {
    start: 103,
    duration: 21,
    life: 65,
    count: 2140,
    speed: 10,
    lift: 9.7,
    base: 1,
    gravity: 15,
    drag: 1,
    size: 0.025,
    stretch: 0.009,
    color: [4.51, 1.62, 0.23],
  })
  burst(ctx, {
    start: 119,
    duration: 78,
    count: 1650,
    life: 51,
    base: 2.3,
    speed: 3.8,
    lift: 7.5,
    gravity: 5,
    size: 0.019,
    color: [3.5, 1.53, 0.23],
  })
  rockRain(ctx, { start: 104, duration: 34, count: 156, life: 85, base: 1.58, speed: 6.3, size: 0.281, gravity: 13, lift: 8.35 })
  plume(ctx, {
    start: 108,
    duration: 21,
    life: 83,
    base: 2.3,
    count: 95,
    lift: 1.1,
    size: 1.21,
    speed: 5.5,
    color: [0.29, 0.094, 0.038],
  })
  plume(ctx, {
    start: 147,
    duration: 55,
    life: 115,
    base: 1.6,
    count: 110,
    lift: 3.1,
    size: 1.46,
    speed: 2.2,
    color: [0.084, 0.046, 0.037],
    opacity: 0.38,
  })
  return ctx.finish()
}
