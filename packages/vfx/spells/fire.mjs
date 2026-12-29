import { s, clamp, PI, material, mesh, grid, fxUniform, on, disc } from './kit.mjs'
// A folded, rising shell with independent turbulent texture and rim. Each arc is only a portion of the shell.
export function furnace(ctx, { start = 100, end = 216, max = 3.5, height = 4.3, order = 5 } = {}) {
  const body = mesh(
    ctx.core,
    grid(168, 86),
    material(
      `
 float t=aux.x;
 float life=sat(aux.y);
 vec3 w=vec3(P.x,P.y*1.18-t*1.13,P.z);
 vec2 p=vec2(dot(w,vec3(.123,.026,.082)),dot(w,vec3(-.025,.107,.037)));
 vec2 q=p+warp(p*1.14+life*.12)*.171;
 float t1=fb(q*1.62+vec2(.01,-t*.125));
 float t2=fb(2.6*q+vec2(.1,-.12*t)+warp(3.2*q)*.11);
 float t3=fb(q*7.8+vec2(.0,-t*.37));
 float h=U.y;
 float tongue=fb(vec2(cos(U.x*TAU),sin(U.x*TAU))*.24+life*.12);
 float top=1.-smoothstep(.36,.89+(.18*tongue),h-.43*(t1-.5)-.23*(t2-.5));
 float edge=edgeLight(faceN());
 float lava=.56*t1+.26*t2+.18*t3;
 float fire=1.-smoothstep(.19,.87,life);
 float A=sat((lava-.15)*1.6+.16*edge+.145*fire-.27*h-.28*life);
 vec3 coal=vec3(.064,.008,.002);
 vec3 orange=vec3(2.11,.208,.011);
 vec3 hot=vec3(3.7,1.23,.12);
 vec3 white=vec3(4.3,2.8,.96);
 rgb=mix(coal,orange,smoothstep(.06,.59,A));
 rgb=mix(rgb,hot,smoothstep(.52,.78,A));
 rgb=mix(rgb,white,smoothstep(.77,.98,A));
 float cracks=band(lava-.49,.027);
 rgb+=vec3(2.4,.58,.048)*(edge*.67+cracks*.69)*(1.-.4*life);
 alpha=sat(1.3*top*smoothstep(.17+life*.21,.46+life*.15,lava+.26*fire+.16*edge));
 rgb*=.52+.48*lava;alpha*=smoothstep(0.,.13,h+.095)*(1.-smoothstep(.84,1.,h));
 `,
      {
        mode: 'alpha',
        vert: `
 float a=TAU*U.x, q=U.y, t=aux.x;
 float r=pow(max(.0001,sin(q*PI)),.61)+.395*(1.-q);
 vec3 radial=vec3(cos(a),0.,sin(a));
 vec3 v=radial*(.23+.09*q)+vec3(.0,q*.4,.0);
 float n=fb3(v-vec3(.0,t*.18,0.))-.5;
 float n1=fb3(v*2.9-t*.11)-.5;
 r*=1.+.49*n+.24*n1+.12*cos(a*5.-t*1.7+q*4.);
 float petal=pow(abs(cos(a+q*.69-.27)),5.);
 r*=.87+petal*.15;
 p=radial*r;
 p.y=q*(.82+.37*n+.13*n1+.26*petal);
 p.x+=.15*q*q;
 `,
      },
    ),
    order,
    'convection',
  )
  const leaves = []
  for (let i = 0; i < 2; i++) {
    const wing = mesh(
      ctx.core,
      grid(112, 32),
      material(
        `
 vec2 uv=vec2(U.x,U.y*.36+aux.x*.057);
 float n=fb(uv*1.7+warp(uv*1.26)*.23-vec2(aux.x*.22,0.));
 float l=fb(uv*vec2(3.,6.)-vec2(aux.x*.68,0.));
 float h=U.y-.72+.13*(n-.4);
 float m=pow(sat(sin(PI*U.x)),.61);
 rgb=mix(vec3(.37,.03,.001),vec3(3.7,1.42,.16),sat(1.6*(n-.1)+l*.29))*(.3+2.55*band(h,.036)+.76*band(U.y-.944,.017));
 alpha=m*(.17+smoothstep(.36,.75,n+.087*l))*smoothstep(0.,.56,U.y)*smoothstep(0.,.07,1.-U.y);
 `,
        {
          vert: `
 float u=U.x,v=U.y;
 float a=u*3.96+aux.z+aux.x*.88;
 float flake=fb(vec2(u*.82-aux.x*.16,v*.25))-.5;
 float d=(1.02+.36*sin(PI*u))*mix(.61,1.21,v)+flake*.17;
 p=vec3(cos(a)*d,(.03+u*u*.81)*(.68+.32*v)+.22*flake,sin(a)*d);
 `,
        },
      ),
      order + 1,
      'petal',
    )
    leaves.push(wing)
  }
  ctx.tick((f, t, args, miss) => {
    const age = clamp((f - start) / (end - start)),
      r = s(0, 0.4, age),
      q = s(0.99, 0.79, age),
      heat = s(1, 0.5, age)
    const grow = 1 - Math.exp(-age * 10.5)
    on(body, (miss ? 0.23 : 1) * s(0, 0.045, age) * (0.32 + 0.68 * s(1.15, 0.52, age)))
    body.scale.set(max * grow * 0.89 + 0.001, height * (0.68 + 0.32 * r) * grow + 0.001, max * grow * 0.83 + 0.001)
    body.position.y = 0.024 + age * 0.41
    fxUniform(body).aux.value.set((f - start) / 60, age, 0, 0)
    for (let i = 0; i < 2; i++) {
      const l = leaves[i]
      const u = clamp((age - 0.03 * i) * 1.15),
        k = 0.01 + 1 - (1 - u) ** 2.7
      l.scale.set(max * 0.83 * k, height * 1.41 * k, max * 0.72 * k)
      on(l, (miss ? 0.1 : 0.78) * s(0, 0.14, u) * s(1, 0.46, u))
      fxUniform(l).aux.value.set((f - start) * 0.018, age, i * PI + 0.47, 0)
    }
  })
}
export function fissure(
  ctx,
  { start = 45, duration = 110, radius = 5, col = [3.6, 0.61, 0.042], branches = 12, scale = 1, spin = 0 } = {},
) {
  const o = disc(
    ctx.core,
    radius,
    `
 vec2 rp=q;
 float field=fb(rp*.87+aux.x*.035);
 float nn=fb(q*2.1+.15*warp(q*.52));
 float phase=(a+aux.w)/TAU*aux.z+field*.59+nn*.2;
 float fi=fract(phase)-.5;
 float crack=abs(fi)*max(.1,r);
 float det=abs(fract((phase+.12*nn)*3.+fb(rp*1.2))-.5)*max(.15,r);
 float reach=aux.x*(.53+.45*fogN(q*.44));
 float edge=1.-smoothstep(reach-.12,reach+.04,r);
 float inner=exp(-r*6.1);
 float v=band(crack,.0035)+band(crack,.023)*.28+.26*band(det,.0065)*smoothstep(.43,.69,nn)+.43*inner;
 rgb=tint.rgb*(.21+nn)*v*(.52+.56*field);
 alpha=edge;
 `,
    {},
    0.025,
    3,
  )
  o.scale.x = scale
  fxUniform(o).tint.value.set(...col, 1)
  ctx.tick((f, t, args, miss) => {
    const u = clamp((f - start) / duration)
    on(o, miss ? 0 : s(0, 0.12, u) * s(1.1, 0.69, u))
    fxUniform(o).aux.value.set(s(0, 0.45, u), 0, branches, spin)
  })
}
