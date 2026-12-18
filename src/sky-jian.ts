// Riding sword. Local +Z points forward, +Y is the surface under the soles.
// All facets, chased gold and suspended fins share one buffer.
import * as T from 'three'
import type { BladeStyleConfig } from './blade-style'

export function skyJian(style: BladeStyleConfig) {
  const vertices: number[] = [],
    tones: number[] = []
  type Row = [number, number, number, number?, number?] // length, half span, rise, lateral, height
  function loft(rows: Row[], colors: number[], full = false) {
    const ring = full
      ? [
          [1, 0],
          [0.79, 0.6],
          [0.56, 0.79],
          [0.51, 0.81],
          [0.12, 0.92],
          [0, 1],
          [-0.12, 0.92],
          [-0.51, 0.81],
          [-0.56, 0.79],
          [-0.79, 0.6],
          [-1, 0],
          [-0.55, -0.79],
          [0, -1],
          [0.55, -0.79],
        ]
      : [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ]
    function v(i: number, j: number, c: number) {
      const [z, w, h, x = 0, y = 0] = rows[i],
        [u, t] = ring[j % ring.length]
      vertices.push(x + w * u, y + h * t, z)
      tones.push(c)
    }
    for (let i = 1; i < rows.length; i++)
      for (let j = 0; j < ring.length; j++) {
        const c = colors[j % colors.length]
        v(i - 1, j, c)
        v(i - 1, j + 1, c)
        v(i, j, c)
        v(i, j, c)
        v(i - 1, j + 1, c)
        v(i, j + 1, c)
      }
  }
  // Silver edges surround two deep-blue channels with gold hairlines.
  loft(
    [
      [-0.94, 0, 0],
      [-0.73, 0.176, 0.056],
      [-0.53, 0.222, 0.058],
      [-0.36, 0.185, 0.048],
      [0.37, 0.167, 0.046],
      [0.78, 0.145, 0.039],
      [1.19, 0.111, 0.031],
      [1.57, 0.053, 0.019],
      [1.82, 0, 0],
    ],
    [0, 1, 4, 2, 3, 3, 2, 4, 1, 0, 1, 2, 2, 1],
    true,
  )
  const gold = [4, 5, 4, 5]
  loft(
    [
      [-1.42, 0, 0],
      [-1.31, 0.057, 0.054],
      [-1.2, 0.034, 0.034],
      [-0.78, 0.049, 0.044],
      [-0.65, 0, 0],
    ],
    [2, 1, 2, 1],
  )
  for (const z of [-1.32, -1.21, -1.03, -0.94])
    loft(
      [
        [z - 0.036, 0.041, 0.042],
        [z, 0.061, 0.056],
        [z + 0.028, 0.04, 0.041],
      ],
      gold,
    )
  for (const s of [-1, 1]) {
    // Swept guard, separated feather and a pair of openwork arcs around the pommel.
    loft(
      [
        [-1.21, 0, 0, s * 0.439, 0.137],
        [-0.95, 0.041, 0.027, s * 0.337, 0.083],
        [-0.79, 0.085, 0.05, s * 0.225, 0.045],
        [-0.68, 0.064, 0.048, s * 0.117, 0.026],
        [-0.51, 0, 0, s * 0.038, 0.054],
      ],
      gold,
    )
    loft(
      [
        [-1.3, 0, 0, s * 0.398, 0.154],
        [-0.98, 0.045, 0.037, s * 0.26, 0.104],
        [-0.83, 0.051, 0.042, s * 0.175, 0.069],
        [-0.69, 0, 0, s * 0.1, 0.053],
      ],
      [0, 1, 2, 1],
    )
    loft(
      [
        [-1.37, 0, 0, s * 0.267, 0.085],
        [-1.06, 0.028, 0.021, s * 0.165, 0.045],
        [-0.91, 0.039, 0.03, s * 0.112, 0.059],
        [-0.75, 0, 0, s * 0.06, 0.054],
      ],
      [1, 0, 2, 3],
    )
    loft(
      [
        [-1.55, 0, 0, s * 0.012],
        [-1.36, 0.022, 0.017, s * 0.105],
        [-1.23, 0.018, 0.017, s * 0.108],
        [-1.1, 0, 0, s * 0.032],
      ],
      gold,
    )
    loft(
      [
        [-0.84, 0, 0, s * 0.22, 0.048],
        [-0.65, 0.03, 0.019, s * 0.205, 0.04],
        [-0.46, 0.012, 0.009, s * 0.142, 0.037],
        [-0.28, 0, 0, s * 0.081, 0.04],
      ],
      gold,
    )
    // A pair of tapered gold scrolls emerge from the guard and follow the fuller.
    const scroll: Row[] = []
    for (let j = 0; j <= 24; j++) {
      const u = j / 24,
        z = -0.65 + u * 1.92
      const x = s * (0.062 + 0.044 * Math.cos(11 * u) * Math.exp(-u * 1.5) - 0.036 * u)
      const w = (0.0035 + 0.004 * Math.cos(11 * u) ** 2) * Math.sin(Math.PI * u)
      scroll.push([z, w, 0.003, x, 0.045 + 0.01 * Math.max(0, -z) - 0.012 * Math.max(0, z)])
    }
    loft(scroll, gold)
    // Inlaid chevrons lead the eye into the point.
    for (const z of [0.5, 0.66, 0.82]) {
      loft(
        [
          [z, 0, 0, s * 0.08, 0.033],
          [z + 0.052, 0.012, 0.006, s * 0.047, 0.037],
          [z + 0.14, 0, 0, 0, 0.04],
        ],
        gold,
      )
    }
    loft(
      [
        [0.83, 0, 0, 0, 0.038],
        [1.14, 0.013, 0.007, s * 0.045, 0.028],
        [1.43, 0, 0, 0, 0.023],
      ],
      [3, 0, 1, 0],
    )
  }
  loft(
    [
      [-1, 0.0, 0, 0, 0.055],
      [-0.737, 0.132, 0.074, 0, 0.065],
      [-0.41, 0, 0, 0, 0.049],
    ],
    gold,
  )
  loft(
    [
      [-0.955, 0, 0, 0, 0.084],
      [-0.735, 0.09, 0.078, 0, 0.091],
      [-0.493, 0, 0, 0, 0.067],
    ],
    [3, 1, 2, 1],
  )
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('tone', new T.Float32BufferAttribute(tones, 1))
  geo.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { gain: { value: 1 }, flow: { value: 0 } },
    vertexShader: `attribute float tone;
      varying vec3 data;
      void main(){
        vec3 n=normalMatrix*normal;
        data=vec3(tone,position.z,dot(n,normalize(vec3(.34,.68,.62))));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec3 data;uniform float gain,flow;
      void main(){
        float t=data.x;
        vec3 c=t<.5?vec3(.37,1.06,1.61):t<1.5?vec3(.034,.42,.83):
               t<2.5?vec3(.009,.046,.146):t<3.5?vec3(.035,.88,1.51):
               t<4.5?vec3(1.23,.71,.29):vec3(.54,.28,.092);
        float d=abs(data.y-mix(-1.85,2.1,fract(flow)));
        float line=1.-smoothstep(.0,.22,d);
        c*=.64+.43*data.z;
        float facet=sin(data.y*8.+data.z*4.);
        c*=1.+.19*facet;
        if(t>1.5 && t<2.5)c+=vec3(.0,.069,.16)*smoothstep(.1,.91,facet);
        c+=vec3(.31,.65,.95)*line*(t<3.5?.58:.22);
        gl_FragColor=vec4(c,gain);
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'Xiao · Ngự kiếm'
  mesh.renderOrder = 6
  mesh.visible = false
  style.pair(mesh)
  // Opaque facets occlude their own inlay. Keep the additive pass read-only.
  mesh.renderOrder = 4
  return mesh
}
