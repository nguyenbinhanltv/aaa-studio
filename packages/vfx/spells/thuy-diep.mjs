import {
  s,
  clamp,
  PI,
  TAU,
  cos,
  sin,
  gate,
  material,
  mesh,
  grid,
  disc,
  on,
  fxUniform,
  group,
  cast,
  particles,
  burst,
  strokes,
} from './kit.mjs'
import { optics } from './water.mjs'

const hydro = `
vec3 course(float a,float w, float r,float tilt,float dir, float seed){
 float echo=.05*cos(a*3.+seed*2.1);
 float x=cos(a),z=sin(a);
 float arc=(x*cos(dir)+z*sin(dir));
 float h=arc*tilt+.062*sin(3.*a+seed);
 return vec3(x*(r+echo),.14+r*(tilt+h),z*r)+w*vec3(-x*.54,.96,-z*.54);
}`
export function create(spec) {
  const ctx = cast(spec),
    { core, extra, tick, light, rand } = ctx
  const rings = [
    [-2.17, -0.6, 1.77, 0.39, 0.135, 0, -1.8],
    [-0.31, 0.82, 1.72, 0.48, 4.39, 12, 1.27],
    [1.85, -0.61, 2.02, 0.52, 3.51, 26, -1.01],
  ]
  for (const [i, [cx, cz, r, tilt, dir, start, phase]] of rings.entries()) {
    const sign = i === 1 ? -1 : 1,
      g = group(core)
    g.position.set(cx, 0, cz)
    const sheets = []
    for (let j = 0; j < 3; j++) {
      const o = mesh(
        g,
        grid(242, 24),
        material(
          `
     float t=time;
     float u=U.x,v=U.y;
     float swimmer=smoothstep(.89,1.,u);
     vec2 uv=vec2(1.83*u-time*1.05,v*.144);
     float foam=.021+.21*swimmer+.13*v;
     ${optics}
     float helix=fb(uv*vec2(1.4,3.7)+warp(uv*1.8)*.16);
     float breakup=smoothstep(aux.w-.13,aux.w+.14,waves*.59+micro*.41);
     float edge=band(v-.926,.023)+.46*band(v-.08,.018);
     float tline=band(v-.59-.068*helix,.017);
     float gloss=(.16+.85*pow(micro,2.))*(.5+helix)*breakup;
     vec3 silver=vec3(.74,1.11,1.42);
     rgb=rgb*.83+silver*gloss*(edge*1.88+tline*.61+smoothstep(.52,.89,helix)*.46);
     rgb+=vec3(.17,.36,.47)*swimmer;
     alpha=(alpha+.07+.56*edge+.24*swimmer)*breakup;
     alpha*=smoothstep(.002,.083,u)*smoothstep(.0,.037,1.-u);
     if(tint.z>.5){alpha*=.74;rgb+=silver*.23*gloss;}
     else{alpha*=.91;}
    `,
          {
            mode: 'alpha',
            depthWrite: j === 0,
            header: hydro,
            vert: `
     float u=U.x,v=U.y-.5;
     float angle=tint.x+(u*.967)*aux.x*tint.y;
     float wave=sin(3.*angle+tint.z*1.72+time*4.71);
     float taper=pow(max(.0,sin(PI*u)),.48);
     float n=fb(vec2(u*3.1-time*1.25,U.y*.191));
     float w=(.381+.145*wave)*taper;
     w*=(.74+.38*sin(2.*angle+time*tint.w));
     float offset=(v+.47*(n-.5))*w;
     float radius=aux.y;
     if(tint.z>.5){
       offset=(tint.z>1.5?-1.:1.)*(.13+.053*wave+.072*n)*taper+v*.053;
       radius+=(tint.z>1.5?.072:-.061)*taper;
     }
     p=course(angle,offset,radius,aux.z,tint.w,tint.x);
     p.y+=.082*taper*(n-.5);
    `,
          },
        ),
        4 + j,
        'folded water ribbon',
      )
      fxUniform(o).tint.value.set(phase, sign, j, dir)
      sheets.push(o)
    }
    const tail = strokes(ctx, g, 800, 10)
    const mark = disc(
      g,
      r * 1.43,
      `
    float a0=atan(-q.y,q.x);
    float az=mod((a0-tint.x)*tint.y+TAU*3.,TAU)/TAU;
    if(az>aux.x)discard;
    vec2 xy=q*.82;
    float n=fb(xy*1.77+.057*warp(q));
    float f=grain(xy*2.5);
    float grad=abs(r-.699+.021*(n-.54)+.008*(f-.5))+max(.0,.029*(n-.32));
    float thick=.033+.041*fb(xy);
    float drops=step(.77,f)*step(.58,grain(xy*1.2));
    float gA=smoothstep(.0,.05,az)*(1.-smoothstep(.91,.98,az));
    float ripple=band(grad-.132*aux.y,.006);
    float wetMask=1.-smoothstep(thick*.48,thick,grad);
    float cut=band(grad-.024,.004);
    float flash=smoothstep(.45,.95,f)*smoothstep(.21,.94,n);
    float spec=pow(max(0.,sin(5.*a0+.53)),8.);
    rgb=mix(vec3(.001,.002,.004),vec3(.008,.027,.039),f*n);
    rgb+=vec3(.18,.32,.46)*flash*(.47+.52*spec)*(.68+cut);
    rgb+=vec3(.04,.12,.16)*ripple;
    alpha=gA*sat(wetMask*.89+drops*smoothstep(.04,.11,grad)*(1.-smoothstep(.075,.19,grad))+.55*ripple*(1.-aux.y));
   `,
      { mode: 'alpha' },
      i * 0.002,
      1 + i,
    )
    fxUniform(mark).tint.value.set(phase, sign, 0, 0)
    const spray = particles(
      ctx,
      extra,
      2500,
      (rnd) => {
        const u = rnd(),
          a = phase + u * TAU * 0.959 * sign,
          h = 0.14 + r * (tilt + (cos(a) * cos(dir) + sin(a) * sin(dir)) * tilt)
        const x = cos(a),
          z = sin(a),
          k = 0.33 + 0.61 * rnd(),
          v = rnd() * 2.18
        return {
          start: start + u * 17 + rnd() * 19,
          life: 14 + 43 * rnd(),
          p: [cx + r * x, h + 0.17 * rnd(), cz + r * z],
          v: [x * k - z * v * sign, 2.7 * (rnd() - 0.18), z * k + x * v * sign],
          size: 0.005 + 0.018 * rnd() ** 2,
          gravity: 13.4,
          drag: 0.98,
          color: [0.56, 0.83, 1.03],
          stretch: 0.002,
        }
      },
      { shape: 'drop', mode: 'alpha', order: 12, start, stop: start + 95 },
    )
    burst(ctx, {
      start: start + 14,
      count: 570,
      center: [cx + r * cos(phase + PI), 0.07, cz + r * sin(phase + PI)],
      speed: 3.1,
      duration: 8,
      base: 0.21,
      lift: 3.13,
      size: 0.018,
      color: [0.39, 0.71, 0.81],
      shape: 'drop',
      gravity: 16,
      life: 32,
    })
    tick((f, t, args) => {
      const rel = f - start,
        front = s(-7, 19, rel),
        life = gate(-7, 5, 39, 70, rel)
      const b = clamp((rel - 27) / 41)
      const R = r * (args.width ?? 1)
      const rot = phase + 0.31 * s(0, 57, rel) * sign
      for (let j = 0; j < 3; j++) {
        const o = sheets[j]
        on(o, life)
        fxUniform(o).tint.value.x = rot
        fxUniform(o).aux.value.set(front * TAU, R, tilt, 0.043 + 0.88 * b)
      }
      const rU = fxUniform(mark)
      rU.aux.value.set(front * 0.975, s(27, 103, rel), 0, 0)
      mark.scale.setScalar(args.width ?? 1)
      on(mark, s(-2, 19, rel) * (1 - 0.32 * s(97, 156, rel)))
      const angle = rot + front * TAU * 0.96 * sign
      light(i, cx + cos(angle) * R * 0.69, 1.05, cz + sin(angle) * R * 0.69, life * 0.84, life * 1.73, life * 2.24, 4.37)
      tail.begin()
      if (life > 0.01)
        for (let j = 0; j < 5; j++) {
          let X = 0,
            Y = 0,
            Z = 0
          for (let l = 0; l <= 139; l++) {
            const u = l / 139,
              a = rot + u * front * TAU * 0.971 * sign
            const k = sin(u * PI) ** 0.5
            const v = sin(a * 3 + j * 0.61 + t * 4.25),
              d = R + 0.062 * cos(a * 4 + j + t),
              x = cos(a),
              z = sin(a),
              A = x * d,
              B = 0.14 + R * (tilt + tilt * cos(a - dir)) + k * ((j - 2) * 0.068 + v * 0.11 + 0.013 * sin(l * 4.1 + j)),
              D = z * d
            const gain = life * k * (0.51 + 0.47 * cos(a * 4 + j + t * 3.77)) * (0.92 - 0.36 * b)
            if (l) tail.line(X, Y, Z, A, B, D, k * 0.041, k * 0.039, 0.74 * gain, 1.38 * gain, 1.81 * gain)
            X = A
            Y = B
            Z = D
          }
        }
      tail.end()
    })
  }
  return ctx.finish()
}
