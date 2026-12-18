// Xiao's spirit jian. The swarm uses metres, +Y to the tip. The attack
// ranks use a unit blade pointing down, with the tip at the path sample.
import * as T from 'three'

type Row = [number, number, number, number?, number?] // height, half width, depth, x, z
// One outline in metres for the close sword and both background detail levels.
const profile: Record<'edge' | 'eye' | 'fork', Row[]> = {
  edge: [
    [0.151, 0.008, 0.004],
    [0.193, 0.014, 0.006],
    [0.238, 0.011, 0.004],
    [0.379, 0.007, 0.003],
    [0.478, 0, 0],
  ],
  fork: [
    [-0.082, 0, 0, 0.012],
    [-0.042, 0.005, 0.004, 0.009],
    [-0.019, 0.007, 0.005, -0.003, 0.004],
    [0.029, 0.004, 0.003, 0.009],
    [0.087, 0, 0],
  ],
  eye: [
    [-0.05, 0, 0, 0.013],
    [0.003, 0.003, 0.003, 0.013],
    [0.066, 0.004, 0.003, 0.003],
    [0.084, 0.004, 0.003, 0.011],
    [0.109, 0.0045, 0.004, 0.021],
    [0.134, 0.004, 0.003, 0.019],
    [0.164, 0.006, 0.004, 0.005],
    [0.208, 0, 0],
  ],
}
function mirror(rows: Row[], side: number): Row[] {
  return rows.map(([y, w, d, x = 0, z = 0]) => [y, w, d, x ? side * x : 0, z ? side * z : 0])
}

// Thin open ribbons follow the actual fork and eye. Keep depth separate from
// the surface index so the ridge can catch light when the camera moves.
export function spiritRanks(ring: boolean) {
  const pos: number[] = [],
    parts: number[] = [],
    indices: number[] = []
  type Section = [number, number, number, number?] // distance from tip, left, right, depth
  function strip(part: number, rows: Section[]) {
    let prev = -1
    for (const [y, l, r, z = 0] of rows) {
      const a = parts.length
      pos.push(l, y, z)
      parts.push(part)
      const b = l === r ? a : a + 1
      if (b !== a) {
        pos.push(r, y, z)
        parts.push(part)
      }
      if (prev >= 0) {
        const last = a - 1
        if (prev !== last) indices.push(prev, last, a)
        if (a !== b) indices.push(last, b, a)
      }
      prev = a
    }
  }
  const unit = (h: number) => (0.478 - h) / 0.56
  for (const side of [-1, 1]) {
    // Exaggerate the gap slightly so the two arcs survive minification.
    function contour(name: 'eye' | 'fork', ids: number[]): Section[] {
      return ids.map((i) => {
        const [y, w, , x = 0, z = 0] = profile[name][i]
        const c = side * x * 2.44
        const hw = w * 2.84
        return [unit(y), c - hw, c + hw, z * side * 2]
      })
    }
    const blade = profile.edge
    strip(
      side > 0 ? 0 : 1,
      (ring ? [4, 3, 2, 1, 0] : [4, 1, 0]).map((i) => {
        const [h, w, d] = blade[i]
        return [unit(h), 0, side * w * 2.16, d]
      }),
    )
    strip(side > 0 ? 2 : 3, contour('eye', ring ? [6, 5, 4, 3, 2, 1, 0] : [6, 4, 2, 0]))
    strip(side > 0 ? 3 : 1, contour('fork', ring ? [4, 3, 2, 1, 0] : [4, 2, 0]))
    if (ring) {
      strip(0, [
        [0.44, side * 0.012, side * 0.012],
        [0.535, side * 0.02, side * 0.045],
        [0.62, side * 0.073, side * 0.073],
      ])
      const strand: Section[] = []
      for (let i = 0; i <= 7; i++) {
        const u = i / 7,
          x = side * 0.035 * u * Math.sin(6.9 * (1 - u) + 0.34),
          w = i === 0 || i === 7 ? 0 : 0.0055
        strand.push([u * 0.55, x - w, x + w, 0.012])
      }
      strip(side > 0 ? 2 : 0, strand)
    }
  }
  if (ring) {
    strip(0, [
      [0.63, 0, 0],
      [0.66, -0.009, 0.009],
      [0.694, 0, 0],
    ])
    // The corona radiates outwards. A travelling sword instead leads with its tip.
    for (let i = 1; i < pos.length; i += 3) pos[i] = 1 - pos[i]
    // Local coordinates for a single soft, camera-facing specular flare.
    strip(6, [
      [-1, -1, 1],
      [1, -1, 1],
    ])
  } else {
    strip(4, [
      [0.48, -0.04, 0.04],
      [2.95, 0, 0],
    ])
    strip(5, [
      [0.75, -0.019, 0.019],
      [2.21, 0, 0],
    ])
  }
  const geometry = new T.InstancedBufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('part', new T.Float32BufferAttribute(parts, 1))
  geometry.setIndex(indices)
  return geometry
}

export function spiritJian(rank = false) {
  const positions: number[] = [],
    tones: number[] = []
  function forge(rows: Row[], enamel: number[], blade = false) {
    const contour = blade
      ? [
          [1, 0],
          [0.66, 0.55],
          [0.12, 0.83],
          [0, 1],
          [-0.12, 0.83],
          [-0.66, 0.55],
          [-1, 0],
          [-0.66, -0.55],
          [-0.12, -0.83],
          [0, -1],
          [0.12, -0.83],
          [0.66, -0.55],
        ]
      : [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ]
    function vertex(i: number, j: number, tone: number) {
      const [y, w, d, x = 0, z = 0] = rows[i],
        [u, v] = contour[j % contour.length]
      const a = x + u * w,
        b = z + v * d
      if (rank) positions.push(a * 65, (0.478 - y) / 0.56, -b * 65)
      else positions.push(a, y, b)
      tones.push(tone)
    }
    for (let i = 1; i < rows.length; i++)
      for (let j = 0; j < contour.length; j++) {
        const t = enamel[j % enamel.length]
        vertex(i - 1, j, t)
        vertex(i, j, t)
        vertex(i, j + 1, t)
        vertex(i - 1, j, t)
        vertex(i, j + 1, t)
        vertex(i - 1, j + 1, t)
      }
  }
  // Forked tail, open drop and alternating strands of light around the edge.
  const gold = [4, 3, 4, 5]
  forge(profile.edge, [0, 1, 2, 2, 3, 0, 0, 1, 2, 2, 3, 0], true)
  for (const s of [-1, 1]) {
    forge(mirror(profile.fork, s), [3, 0, 1, 2])
    forge(mirror(profile.eye, s), gold)
    forge(
      [
        [0.131, 0, 0, s * 0.036],
        [0.17, 0.006, 0.004, s * 0.019],
        [0.191, 0.006, 0.004, s * 0.013],
        [0.23, 0, 0, s * 0.022],
      ],
      [0, 2, 3, 1],
    )
    const strand: Row[] = []
    for (let i = 0; i <= 13; i++) {
      const u = i / 13,
        r = (1 - u) * 0.019,
        a = 6.9 * u + 0.34,
        w = 0.0038 * Math.sin(Math.PI * u)
      strand.push([0.175 + 0.299 * u, w, w * 0.77, s * r * Math.sin(a), s * r * 0.65 * Math.cos(a)])
    }
    forge(strand, s > 0 ? [0, 2, 0, 3] : [4, 0, 2, 0])
  }
  forge(
    [
      [0.086, 0, 0],
      [0.107, 0.006, 0.004],
      [0.135, 0, 0],
    ],
    [2, 0, 3, 0],
  )
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('tone', new T.Float32BufferAttribute(tones, 1))
  g.computeVertexNormals()
  return g
}

export function spiritFinish(swarm = false) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    uniforms: { clock: { value: 0 }, gain: { value: 1 }, phase: { value: 0 }, light: { value: 1 } },
    vertexShader: `
      attribute float tone;
      ${swarm ? 'attribute vec4 aState;' : ''}
      varying vec3 paint;
      varying vec3 state;
      void main(){
        float y=${swarm ? '(position.y+.082)/.56' : '1.-position.y'};
        mat4 transform=mat4(1.);
        #ifdef USE_INSTANCING
          transform=instanceMatrix;
        #endif
        vec4 mv=modelViewMatrix*transform*vec4(position,1.);
        vec3 n=normalize(normalMatrix*mat3(transform)*normal);
        paint=vec3(tone,y,abs(dot(normalize(mv.xyz),n)));
        state=${swarm ? 'aState.xyz' : 'vec3(1.,1.,position.x)'};
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec3 paint;
      varying vec3 state;
      uniform float clock,gain,light,phase;
      void main(){
        float t=paint.x,y=paint.y;
        float reveal=state.x*1.1-y;
        if(reveal<0.)discard;
        vec3 c=t<.5?vec3(.39,1.17,1.74):
               t<1.5?vec3(.014,.097,.23):
               t<2.5?vec3(.035,.94,1.8):
               t<3.5?vec3(.045,.35,.68):
               t<4.5?vec3(1.09,.67,.29):vec3(.46,.27,.104);
        float sink=fract(.63*clock+state.z+phase*.18)*1.45-.19;
        float shine=1.-smoothstep(.0,.084,abs(y-sink));
        c*=.74+.26*paint.z;
        c+=(.12+.45*paint.z)*shine*vec3(.68,.92,1.);
        c+=vec3(.42,1.,1.35)*(1.-smoothstep(0.,.095,reveal));
        gl_FragColor=vec4(c*state.y*mix(.76,1.,light),min(.98,gain)*smoothstep(0.,.05,reveal));

      }`,
  })
}
