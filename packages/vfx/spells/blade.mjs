import { T, material } from './kit.mjs'
// A ridged metal cross section. Local origin at the point, handle at y=1.
export function swordMesh(sabre = false) {
  const pos = [],
    uv = [],
    n = []
  function tri(a, b, c) {
    for (let v of [a, b, c]) {
      pos.push(v[0], v[1], v[2])
      uv.push(v[3], v[4])
    }
  }
  function strip(a, b) {
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length
      tri(a[j], b[j], a[k])
      tri(a[k], b[j], b[k])
    }
  }
  function loft(rows, id) {
    let last
    for (const [x, y, w, z, d] of rows) {
      const row = [
        [-1, 0],
        [-0.62, 0.54],
        [-0.18, 0.94],
        [0, 1],
        [0.18, 0.94],
        [0.62, 0.54],
        [1, 0],
        [0.62, -0.54],
        [0.18, -0.94],
        [0, -1],
        [-0.18, -0.94],
        [-0.62, -0.54],
      ].map(([a, b]) => [x + a * w, y, z + b * d, a, id])
      if (last) strip(last, row)
      last = row
    }
  }
  if (!sabre) {
    loft(
      [
        [0, 0, 0.0002, 0, 0.0002],
        [0, 0.175, 0.034, 0, 0.011],
        [0, 0.57, 0.041, 0, 0.013],
        [0, 0.647, 0.058, 0, 0.013],
        [0, 0.699, 0.043, 0, 0.013],
        [0, 0.756, 0.028, 0, 0.013],
      ],
      0,
    )
    for (const h of [-1, 1]) {
      loft(
        [
          [0.167 * h, 0.625, 0, 0, 0.001],
          [0.135 * h, 0.7, 0.012, 0, 0.012],
          [0.081 * h, 0.759, 0.023, 0, 0.022],
          [0, 0.737, 0.025, 0, 0.023],
          [0, 0.707, 0.004, 0, 0.01],
        ],
        1,
      )
      loft(
        [
          [0.066 * h, 0.521, 0.001, 0, 0.001],
          [0.071 * h, 0.628, 0.005, 0, 0.003],
          [0.055 * h, 0.7, 0.008, 0, 0.008],
          [0.067 * h, 0.738, 0.002, 0, 0.004],
        ],
        2,
      )
    }
    loft(
      [
        [0, 0.63, 0, 0, 0.025],
        [0, 0.713, 0.035, 0, 0.038],
        [0, 0.811, 0.001, 0, 0.021],
      ],
      1,
    )
    loft(
      [
        [0, 0.674, 0, 0, 0.042],
        [0, 0.713, 0.018, 0, 0.054],
        [0, 0.765, 0.001, 0, 0.044],
      ],
      3,
    )
  } else {
    loft(
      [
        [-0.061, 0, 0, 0, 0],
        [-0.034, 0.076, 0.019, 0, 0.006],
        [-0.012, 0.365, 0.018, 0, 0.006],
        [0, 0.747, 0.018, 0, 0.007],
      ],
      0,
    )
    loft(
      [
        [0, 0.725, 0.035, 0, 0.026],
        [0, 0.74, 0.087, 0, 0.035],
        [0, 0.755, 0.041, 0, 0.027],
      ],
      1,
    )
  }
  loft(
    [
      [0, 0.742, 0.019, 0, 0.018],
      [0, 0.8, 0.012, 0, 0.013],
      [0, 0.924, 0.013, 0, 0.013],
      [0, 0.943, 0.018, 0, 0.016],
    ],
    4,
  )
  loft(
    [
      [0, 0.935, 0.025, 0, 0.02],
      [0, 0.957, 0.026, 0, 0.022],
      [0, 1, 0.002, 0, 0.002],
    ],
    2,
  )
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return geo
}
export function metal(tone = [0.19, 0.46, 1.6], gold = false) {
  const m = material(
    `
 float h=vBlade.y,x=abs(U.x);
 float k=U.y;
 vec3 n=faceN();
 float l=sat(dot(n,normalize(vec3(-.45,.77,.49))));
 float glint=pow(sat(dot(reflect(-viewD(),n),normalize(vec3(.52,.84,.37)))),5.);
 float burn=.91+.09*sin(h*58.-time*11.);
 float split=1.-smoothstep(.045,.061,x);
 float line=band(x-.16,.044);
 float edge=smoothstep(.68,1.,x);
 float rune=band(abs(sin(64.*h))*.22-x,.025)*smoothstep(.26,.39,h)*smoothstep(.65,.58,h);
 float hot=.23+.56*l+.77*edge+line*1.21+1.34*split;
 vec3 base=tint.rgb;
 rgb=base*hot*burn+glint*base*.58+vec3(.33,.51,.72)*(.023+edge*.78);
 rgb+=pow(1.-h,4.)*base*.55;
 if(tint.w>.5){
   rgb=base*(.074+.25*l+.45*glint+1.25*line+edge*.8+rune*.82);
   rgb+=vec3(1.,.63,.25)*(line+edge*1.21+glint*.65);
   if(x<.10&&h>.13&&h<.63)rgb*=.068;
 }
 if(k>.5){
   rgb=base*(.22+1.55*l+.75*glint+1.59*edgeLight(n))+.07;
   if(k>2.5)rgb=vec3(4.,2.8,.69);
   if(k>3.5)rgb=base*(.036+.57*band(fract(h*90.)-.5,.092));
 }
 `.replace('smoothstep(.65,.58,h)', '(1.-smoothstep(.58,.65,h))'),
    {
      header: 'varying vec3 vBlade;',
      mode: 'solid',
      vert: `
 vBlade=p;
 if(uv.y<.5&&abs(uv.x)>.001){
  p.x+=sign(uv.x)*aux.x*smoothstep(.0,.19,p.y);
 }
 `,
    },
  )
  m.uniforms.tint.value.set(...tone, gold ? 1 : 0)
  return m
}
