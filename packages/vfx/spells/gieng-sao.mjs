import {
  T,
  s,
  PI,
  cos,
  sin,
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
  plume,
  rockRain,
  strokes,
  wave,
} from './kit.mjs'
const limbs = `
vec3 spine(float u){
 float phase=tint.z;
 float t=time*(.88+.1*tint.z)+phase;
 float hand=tint.x;
 float wave=sin(u*6.1+t*.97);
 float bend=smoothstep(.29,.84,u);
 float drift=u*.93+.15*wave*bend;
 float roll=(u-.69)*14.8+sin(1.73*t)*.54;
 float tail=smoothstep(.49,.77,u);
 float longarm=(1.+.35*tint.w)*tint.y;
 float a=.73+longarm*min(u,.69)+sin(roll)*tail*.53;
 float y=aux.z*(.45+u*.73)+wave*(.31+.47*u)+tail*.67*cos(roll);
 float z=aux.y+sin(t+5.4*u)*(.38+.51*u)+u*.34;
 float crossF=(1.-aux.x)*tint.w;
 a=mix(a,.78+1.36*sin(u*4.68)+1.7*cos(u*3.34)-1.56,crossF);
 y=mix(y,aux.z*.51+.57*sin(u*5.+phase+.74*time),crossF);
 z=mix(z,1.47+u*.35,crossF);
 return mix(vec3(hand*.64,aux.z*.33,.17),vec3(hand*a,y,z),smoothstep(-.125,.145,u));
}
`
export function create(spec) {
  const ctx = cast(spec),
    { core, extra, tick, light, rand } = ctx
  const head = group(core)
  // Convex vitreous body. An off-axis orbit and a circular ocellus sit behind the three moving shutters.
  const orb = mesh(
    head,
    new T.SphereGeometry(1, 116, 68),
    material(
      `
  vec3 n=normalize(P);
  vec2 q=n.xy+.068*vec2(sin(time*1.85),cos(time*2.03));
  float r=length(q);
  float a=atan(q.y,q.x);
  float rad=aux.y;
  float rim=pow(sat(1.-abs(dot(normalize(N),viewD()))),2.35);
  float porous=fb3(P*1.73+time*.032);
  vec3 dark=vec3(.003,.015,.018)*(.56+1.3*porous);
  rgb=dark+vec3(.04,.52,.56)*rim*(.38+porous*.94);
  float iris=(1.-smoothstep(.703,.76,r))*smoothstep(.36,.61,n.z);
  float pulse=.233+.024*sin(2.16*time);
  float pupil=smoothstep(pulse-.007,pulse+.009,r);
  vec2 spoke=vec2(a/TAU*6.+sin(r*13.+time)*.035,r*.27+time*.042);
  float v=fb(spoke),m=fb(spoke*3.+vec2(.1,r*.16));
  float star=pow(max(.001,sin(37.*a+12.*m+8.*r)),6.);
  float ring=band(r-.663+.042*cos(a*3.+time),.013);
  float diffuse=fb(q*.64+warp(q*.6)*.17);
  vec3 ash=vec3(.21,.014,.002);
  float am=sat(.46*v+.37*m+.41*diffuse+.097*star-.227);
  vec3 lens=mix(ash,vec3(1.68,.168,.009),smoothstep(.31,.74,am));
  lens+=vec3(2.21,.86,.031)*smoothstep(.51,.84,am)*(.26+v);
  float corona=band(r-pulse,.034);
  lens+=vec3(2.77,.88,.07)*(.71*corona+.25*star+ring*.42);
  lens*=pupil*(1.-smoothstep(.46,.78,r)*.81);
  float dots=gauss(fract((a+time*.34)*4.77465)-.5,.103)*gauss(r-.52-.077*cos(a-time*.8),.026);
  lens+=vec3(3.64,2.14,.34)*dots;
  vec3 refl=reflect(-viewD(),normalize(N));
  float catchlight=pow(sat(dot(refl,normalize(vec3(-.32,.52,.92)))),125.);
  lens+=vec3(1.5,1.69,1.51)*catchlight+vec3(.067,.081,.091)*pow(max(refl.y,0.),10.);
  rgb=mix(rgb,lens,.98*iris*aux.x);
  rgb+=vec3(.035,.41,.53)*band(r-.782,.013)*aux.x*smoothstep(.45,.55,n.z);
 `,
      { mode: 'solid', side: T.FrontSide },
    ),
    0,
    'star pupil',
  )
  orb.scale.set(1.42, 1.39, 1.28)
  const shutters = []
  for (let i = 0; i < 3; i++) {
    const skin = mesh(
      head,
      grid(94, 61),
      material(
        `
   float u=U.x,v=U.y;
   vec3 n=faceN();float k=edgeLight(n);
   float grainA=fb3(P*.49+time*.022);
   float grainB=fb3(P*1.57);
   float line=band(sin(v*51.+u*8.+grainA*3.),.17);
   float l=max(.0,dot(n,normalize(vec3(.31,.84,.45))));
   vec3 c=mix(vec3(.004,.012,.016),vec3(.035,.174,.188),l*(.12+.88*grainB));
   float dots=band(fract(u*33.)-.5,.111)*band(v-.042,.006);
   float lip=band(v-.005,.006)*(.62+grainB*.76);
   float edge=band(u,.009)+band(u-1.,.011);
   rgb=c*(grainA+.46)+vec3(.015,.27,.35)*(.23*line+.57*k+.19*edge)*grainA;
   rgb+=vec3(.058,.61,.7)*(lip+.46*dots+.086*edge*grainA);
   rgb+=vec3(1.,.23,.014)*aux.x*band(v-.019,.005);
  `,
        {
          mode: 'solid',
          vert: `
   float a=TAU*(tint.x+U.x*.334)+U.y*1.39+aux.x*.61;
   float aperture=aux.x*(.984+.055*sin(a*3.+time*.61));
   float theta=mix(aperture,PI,U.y);
   vec3 ray=vec3(sin(theta)*cos(a),sin(theta)*sin(a),cos(theta));
   float field=fb3(ray*.57+time*.016);
   p=ray*vec3(1.56,1.53,1.419)*(1.+(.105*field-.048)*smoothstep(0.,.15,U.y)+.018*cos(U.y*44.+a*3.));
  `,
        },
      ),
      0,
      'carapace',
    )
    fxUniform(skin).tint.value.x = i / 3
    shutters.push(skin)
  }
  const tendrils = []
  for (let i = 0; i < 6; i++) {
    const limb = mesh(
      head,
      grid(34, 132),
      material(
        `
   float u=U.x,v=U.y;
   vec3 n=faceN();
   float g=fb3(P*.93);
   float ridges=pow(.5+.5*cos(v*272.+g*4.),2.);
   float cuticle=.34+.68*fb(vec2(u*1.95,v*3.1))+.25*ridges;
   float light=max(.0,dot(n,normalize(vec3(.43,.81,.35))));
   vec3 col=mix(vec3(.005,.008,.014),vec3(.107,.053,.059),light*.84);
   float wet=pow(max(.0,dot(n,normalize(viewD()+vec3(.65,1.,.13)))),19.);
   float rim=edgeLight(n);
   float track=sin(TAU*(u+.061*sin(7.*v+time)));
   vec2 uv=vec2((abs(track)-.39)*2.6,fract(v*21.)*2.-1.);
   float sucker=length(uv);
   float pits=1.-smoothstep(.49,.65,sucker);
   float lip=band(sucker-.63,.138);
   float phosphor=pow(.5+.5*cos(v*185.),4.)*band(abs(track)-.943,.036);
   col=mix(col,vec3(.001,.005,.006),pits);
   col+=vec3(.224,.105,.071)*lip*(.27+light);
   col+=vec3(.071,.28,.34)*(wet*.86+.59*rim+.87*phosphor);
   rgb=col*cuticle;
  `,
        {
          mode: 'solid',
          header: limbs,
          vert: `
   float u=U.y;
   vec3 point=spine(u),tang=normalize(spine(u+.002)-spine(u-.002));
   vec3 right=normalize(cross(tang,vec3(.057,.18,1.)));
   vec3 up=cross(tang,right);
   float a=TAU*U.x+u*4.2+time*.53;
   float radius=aux.w*(.035+.965*pow(1.-u,1.03))*(1.+.052*cos(270.*u));
   p=point+radius*(cos(a)*right+sin(a)*up);
  `,
        },
      ),
      0,
      'coiled limb',
    )
    const j = i >> 1,
      h = i % 2 === 0 ? 1 : -1
    fxUniform(limb).tint.value.set(h, [3.25, 3.9, 3.43][j], i * 1.93 + 0.6, j === 0 ? 1 : 0)
    fxUniform(limb).aux.value.set(0, [0.29, -0.62, -0.91][j], [0.23, 1.36, -1.2][j], [0.394, 0.278, 0.244][j])
    tendrils.push(limb)
  }
  const halo = strokes(ctx, extra, 1800, 9)
  tick((f, t, args) => {
    const aperture = s(79, 126, f),
      lift = s(-28, 57, f),
      expose = s(55, 94, f)
    head.position.set(0, 1.59 + 1.27 * lift + 0.094 * sin(2.89 * t), 0)
    head.rotation.y = 0.135 * sin(2.42 * t) - 0.055
    head.rotation.x = -0.13 + 0.091 * cos(2.25 * t)
    head.scale.setScalar(0.68 + 0.32 * lift)
    fxUniform(orb).aux.value.set(aperture, 1, 0, 0)
    for (const m of shutters) fxUniform(m).aux.value.x = aperture
    for (const m of tendrils) fxUniform(m).aux.value.x = expose
    halo.begin()
    for (let j = 0; j < 4; j++) {
      const ph = t * (0.78 + 0.13 * j) + j * 2.2
      let x = 0,
        y = 0,
        z = 0
      for (let i = 0; i <= 120; i++) {
        const u = i / 120,
          a = ph + 3.5 * u
        const R = (0.68 + 0.32 * lift) * (1.72 + j * 0.066 + 0.031 * sin(i * 2.65 + t * 4))
        const X = cos(a) * R,
          Y = head.position.y + sin(a) * R * 0.83 + 0.29 * cos(a * 2 + ph),
          Z = -0.41 + 0.5 * sin(a * 0.66 + ph)
        const k = sin(u * PI) * (0.72 + 0.22 * sin(i * 0.19 + t))
        if (i) halo.line(x, y, z, X, Y, Z, 0.036 * k, 0.032 * k, 0.046 * k, 0.86 * k, 1.13 * k)
        x = X
        y = Y
        z = Z
      }
    }
    halo.end()
    light(0, 0, 1.13, 0, 0.02, 1.86 - 0.66 * aperture, 2.49 - 0.79 * aperture, 7)
    light(1, 0, 2.1, 1.32, 3.2 * aperture, 0.54 * aperture, 0.052 * aperture, 5.64)
    light(2, 0, 0.91, 3, 0.036, 2.51 * s(174, 225, f), 3.5 * s(174, 225, f), 6)
  })
  const pool = disc(
    core,
    4.8,
    `
  float a1=a-r*4.1+time*.82;
  vec2 t=vec2(cos(a1),sin(a1))*r;
  float n=fb(t*.74+warp(t*1.9)*.077);
  float arc=band(r-.55+.14*(n-.5),.007)+.45*band(r-.38+.062*(n-.5),.024);
  rgb=vec3(.026,.62,.79)*(.056+n*arc+pow(n,4.)*.98);
  alpha=smoothstep(.03,.43,r)*(1.-smoothstep(.53,.77,r));
 `,
    {},
    0.01,
    2,
  )
  tick((f) => on(pool, 0.34 + 0.61 * s(141, 56, f)))
  particles(
    ctx,
    extra,
    5500,
    (r) => ({
      start: r() * 240 - 36,
      life: 24 + 84 * r(),
      p: [r(), r(), r()],
      size: 0.007 + 0.012 * r(),
      color: [0.037, 0.72, 0.91],
    }),
    {
      motion: `
 float a=part0.x*TAU+u*3.;float r=(.83+part0.z*2.36)*(1.-.51*u);
 float y=u*(1.2+part0.y*3.87);pos=vec3(cos(a)*r,y,sin(a)*r);
 gain*=1.-.7*smoothstep(87.,154.,frame);
 `,
    },
  )
  wave(ctx, { start: 6, end: 94, from: 0.85, size: 3.63, color: [0.041, 0.73, 0.86], width: 0.06, amp: 0.66 })
  const crack = disc(
    core,
    8.38,
    `
  float n=fb(vec2(q.y,.17)*1.53),m=fb(q*1.39+vec2(.01,time*.031));
  float x=abs(q.x-.12*(n-.5)-.069*(m-.5));
  float h=aux.x,w=.015+.16*h;
  float sweep=1.-smoothstep(h-.26,h+.01,.24-q.y);
  float s1=band(x-w*.4,.008)+.72*band(x,.026)+.55*band(x-w,.008);
  rgb=vec3(.03,1.4,2.7)*(s1+.63*gauss(x,w))*(m+.43);
  alpha=sweep*(1.-smoothstep(.1,.52,q.y))*(1.-smoothstep(.68,1.,r));
 `,
    {},
    0.034,
    3,
  )
  tick((f, t, a, miss) => {
    const q = s(177, 237, f)
    on(crack, miss ? 0 : s(174, 199, f))
    fxUniform(crack).aux.value.x = q * 1.28
  })
  for (let j = 0; j < 7; j++) {
    const st = 173 + j * 6,
      center = [0.4 * sin(j * 4), 0, -1.25 + j * 1.16]
    rockRain(ctx, {
      start: st,
      duration: 14,
      life: 105,
      count: 23,
      center,
      scatter: 1.21,
      base: 0.28,
      lift: 2.28,
      gravity: 1.61,
      levitate: 1.66,
      speed: 3.86,
      size: 0.46,
      color: [0.018, 0.51, 0.67],
    })
    burst(ctx, {
      start: st,
      duration: 23,
      count: 220,
      center,
      base: 0.48,
      lift: 4.43,
      speed: 3.6,
      color: [0.05, 0.74, 0.98],
      gravity: 8,
      size: 0.018,
    })
  }
  plume(ctx, {
    start: 165,
    duration: 53,
    count: 120,
    center: [0, 0.11, 2.39],
    base: 1.23,
    lift: 1.5,
    life: 62,
    speed: 2.12,
    size: 1.1,
    color: [0.046, 0.22, 0.27],
    opacity: 0.34,
  })
  return ctx.finish()
}
