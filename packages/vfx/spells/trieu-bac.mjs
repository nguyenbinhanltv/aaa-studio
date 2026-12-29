import {
  s,
  clamp,
  gate,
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
  lightDisc,
} from './kit.mjs'
import { optics, vortex } from './water.mjs'
export function create(spec) {
  const ctx = cast(spec),
    { core, extra, tick, light, rand } = ctx
  const pieces = []
  for (let i = 0; i < 2; i++) {
    const skin = mesh(
      core,
      grid(192, 108),
      material(
        `
  float t=aux.z;
  float u=U.y;
  vec2 uv=vec2(U.x*2.-u*.38+.04*t,u*1.13-time*.69);
  uv+=warp(uv*.77)*.17;
  float foam=smoothstep(.71,1.,u)*.39+.23*(1.-smoothstep(.0,.17,u))+.001;
  ${optics}
  float stripes=pow(sat(fb(vec2(U.x*2.+U.y*.5,U.y*5.-time*.77)+warp(uv)*.24)),.73);
  if(tint.a>.5){
    rgb*=.36;
    rgb+=vec3(.11,.27,.36)*sat(caustic+.57*streak)*stripes*.29;
    alpha*=.75;
  }else{
    alpha*=smoothstep(.052,.45,stripes);
    rgb+=vec3(.16,.29,.4)*smoothstep(.64,.89,stripes)*(.3+crest*.48);
  }
  rgb*=.41+.6*crest;alpha*=1.-smoothstep(.944,.995,u-.081*(waves-.5)-.04*(micro-.5));
 `,
        {
          header: vortex,
          mode: 'alpha',
          vert: `
   float v=U.y;
   p=funnel(U.x*TAU,v,aux.z,aux.x,aux.y,aux.w);
   if(tint.a>.5){p.xz*=.72;p.y*=.934;}
 `,
        },
      ),
      i + 1,
      'maelstrom',
    )
    fxUniform(skin).tint.value.w = i === 0 ? 1 : 0
    pieces.push(skin)
  }
  // Falling lip, with a curling cross section. Each tier rotates about the same world axis.
  for (let j = 0; j < 2; j++) {
    const lip = mesh(
      core,
      grid(228, 32),
      material(
        `
   float u=U.y;vec2 uv=vec2(3.*U.x-time*.44,.49*u-time*.13);
   float foam=.25+.269*sin(u*PI);
   ${optics}
   alpha*=smoothstep(0.,.18,u)*smoothstep(0.,.18,1.-u)*smoothstep(.24,.62,micro*.42+beads*.26+.39*waves+aux.x*.13);
   rgb*=.49+rim*.43;
  `,
        {
          mode: 'alpha',
          header: vortex,
          vert: `
   float i=tint.w;
   float q=U.x*TAU+.47*i;
   float u=.91-.074*i+.08*sin(PI*(U.y-.26));
   vec3 center=funnel(q,u,aux.z,aux.x,aux.y,aux.w);
   vec2 dir=normalize(center.xz);
   float n=fb(vec2(4.*U.x+time*.07,U.y*.54-.42*time));
   float c=U.y*4.53-1.5;
   float w=(.39-.08*i)*(.49+n);
   center.xz+=dir*(.15+sin(c)*.51+.27*U.y)*w;
   center.y+=cos(c)*.27+.25*(n-.5);
   p=center;
  `,
        },
      ),
      4 + j,
      'curling lip',
    )
    fxUniform(lip).tint.value.w = j
    pieces.push(lip)
  }
  for (let i = 0; i < 5; i++) {
    const sheet = mesh(
      core,
      grid(160, 16),
      material(
        `
    vec2 uv=vec2(1.52*U.x-time*.52,U.y*.263);
    float foam=.018+.145*U.y;
    ${optics}
    alpha*=smoothstep(0.,.41,U.y)*smoothstep(.0,.12,1.-U.y)*smoothstep(.16,.74,waves);
    rgb+=vec3(.14,.27,.32)*band(U.y-.87,.011);rgb*=.55;alpha*=.72;
  `,
        {
          mode: 'alpha',
          header: vortex,
          vert: `
    float i=tint.w,h=U.x;
    float a=i*1.256637+U.y*.86+4.36*h+.16*sin(h*7.+time+i);
    p=funnel(a,h,aux.z,aux.x,aux.y,aux.w);
    float n=fb(vec2(h*2.6-.83*time,U.y*.41));
    p.xz*=1.+.043*U.y+.083*n;p.y+=.05*n;
  `,
        },
      ),
      6,
      'stratified current',
    )
    fxUniform(sheet).tint.value.w = i
    pieces.push(sheet)
  }
  const mist = particles(
    ctx,
    extra,
    15500,
    (r) => ({
      start: 12 + 187 * r(),
      life: 14 + r() * 50,
      size: 0.004 + 0.023 * r() ** 3,
      p: [r(), r(), r()],
      v: [r(), r(), r()],
      color: [0.27, 0.54, 0.67],
      stretch: 0.0019,
    }),
    {
      shape: 'drop',
      mode: 'alpha',
      order: 11,
      motion: `
 float k=part0.x;
 float a=TAU*part0.z+time*1.39+u*1.48;
 float v=k<.48?.02+.19*part1.x:(k<.88?.83+.15*part1.x:part1.x);
 float rise=smoothstep(21.,112.,frame);
 float d=1.29-.28*sin(3.55*v)+.41*rise*smoothstep(.58,1.,v)+u*(.43+part0.y*.94);
 float y=v*(1.12+3.39*rise)+u*(1.-u)*3.83*part1.y-.82*u*u;
 pos=vec3(cos(a)*d,y,sin(a)*d);
 vel=vec3(-2.*sin(a),2.-5.*u,2.*cos(a));
 gain*=smoothstep(11.,32.,frame)*(.46+.54*part1.y);`,
    },
  )
  const pool = disc(
    core,
    4.6,
    `
  vec2 xy=rot(q,time+.66*r);
  float n=fb(xy*.92+warp(q*.93-time*.29)*.14);
  float d=r-.412-.22*(n-.5);
  float m=fb(xy*2.83+time*.12);
  float swirl=band(d,.067)+.21*band(d-.136,.018)+.083*band(d-.27,.023);
  float h=pow(.5+.5*sin(r*113.+n*4.-time*11.),3.);
  rgb=vec3(.092,.22,.315)*(.066+.21*h+.69*n*m+swirl*(.23+n*n));
  alpha=(.21+.78*swirl)*(1.-smoothstep(.52,.91,r))*(1.-smoothstep(.01,.77,-d));
 `,
    {},
    0.014,
    2,
  )
  const lightWhorl = lightDisc(core, 4.71, [0.021, 0.11, 0.14])
  const inlet = []
  for (let j = 0; j < 3; j++) {
    const stream = mesh(
      core,
      grid(72, 10),
      material(
        `
    vec2 uv=vec2(U.x*1.22-.91*time,U.y*.24);float foam=.34;
    ${optics}
    alpha*=smoothstep(.01,.24,U.x)*sin(U.y*PI)*.68*smoothstep(0.,.07,1.-U.x);
    rgb+=vec3(.27,.61,.87)*U.x*U.x;
  `,
        {
          mode: 'alpha',
          vert: `
    float k=aux.x,u=U.x,v=U.y-.5,j=tint.x;
    float x=k-1.+(u-1.)*.45;
    float n=fb(vec2(u,v*.17));
    p=vec3(7.2*x,.08-3.2*x+sin(PI*x*.9)*.42,cos(x*4.)*.27);
    p.y+=v*(1.38-1.26*u)+.132*(n-.5)+j*(1.-u)*.76;
    p.z+=j*(1.-u)*1.26+v*.47;
   `,
        },
      ),
      4,
      'inlet',
    )
    fxUniform(stream).tint.value.x = j - 1
    inlet.push(stream)
  }
  tick((f, t, args) => {
    const rise = s(26, 111, f),
      h = 0.19 + 1.29 * s(10, 41, f) + 3.04 * rise + 0.13 * sin(5 * t) * rise
    const g = gate(9, 34, 260, 290, f),
      ang = t * 2.73 * (args.swirl ?? 1)
    const spread = (0.13 + 0.87 * s(9, 37, f)) * (args.width ?? 1)
    for (let i = 0; i < pieces.length; i++) {
      const o = pieces[i]
      on(o, i >= 2 && i <= 3 ? g * s(45, 106, f) : g)
      fxUniform(o).aux.value.set(rise, h, ang, spread)
    }
    for (const o of inlet) {
      on(o, gate(-8, 1, 18, 35, f))
      fxUniform(o).aux.value.x = clamp(0.616 + f / 34)
    }
    on(pool, g)
    on(lightWhorl, g)
    light(0, 0, 0.97, 0, 0.11 * g, 0.63 * g, 1.14 * g, 6.8)
    light(1, 0, h, 0, 0.18 * g, 0.91 * g, 1.58 * g, 6.7)
  })
  for (let j = 0; j < 3; j++)
    wave(ctx, {
      start: 13 + 46 * j,
      end: 110 + 50 * j,
      from: 0.5 + 1.12 * j,
      size: 4.46,
      amp: 0.32,
      wind: 0.12,
      width: 0.023,
      color: [0.19, 0.45, 0.52],
    })
  burst(ctx, {
    start: 12,
    duration: 9,
    life: 42,
    count: 1450,
    speed: 6.26,
    lift: 6.4,
    gravity: 18,
    base: 0.27,
    drag: 0.98,
    size: 0.024,
    stretch: 0.003,
    color: [0.29, 0.48, 0.6],
    shape: 'drop',
  })
  plume(ctx, {
    start: 18,
    count: 125,
    duration: 171,
    lift: 0.46,
    base: 1.52,
    life: 49,
    speed: 2.3,
    size: 1.16,
    color: [0.29, 0.46, 0.52],
    opacity: 0.14,
    order: 9,
  })
  plume(ctx, {
    start: 91,
    count: 129,
    duration: 127,
    lift: 0.34,
    base: 1.84,
    center: [0, 4.44, 0],
    life: 47,
    speed: 1.1,
    size: 0.97,
    color: [0.33, 0.49, 0.59],
    opacity: 0.13,
    order: 9,
  })
  return ctx.finish()
}
