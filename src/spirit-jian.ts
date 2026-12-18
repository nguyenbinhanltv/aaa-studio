// Xiaoâ€™s spirit jian. The swarm uses metres, +Y to the tip. The attack
// ranks use a unit blade pointing down, with the tip at the path sample.
import * as T from 'three'

export function spiritJian(rank = false) {
  const positions: number[] = [],
    tones: number[] = []
  type Row = [number, number, number, number?, number?] // height, half width, depth, x, z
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
  // Continuous cutting edges, two different blue bevels and a luminous spine.
  forge(
    [
      [0.008, 0.008, 0.003],
      [0.048, 0.016, 0.006],
      [0.082, 0.012, 0.005],
      [0.379, 0.008, 0.0036],
      [0.432, 0.006, 0.003],
      [0.478, 0, 0],
    ],
    [0, 1, 2, 2, 3, 0, 0, 1, 2, 2, 3, 0],
    true,
  )
  const gold = [4, 5, 4, 5]
  forge(
    [
      [-0.082, 0, 0],
      [-0.067, 0.009, 0.007],
      [-0.055, 0.005, 0.005],
    ],
    gold,
  )
  forge(
    [
      [-0.056, 0.005, 0.005],
      [0.013, 0.006, 0.006],
    ],
    [3, 1],
  )
  forge(
    [
      [-0.055, 0.006, 0.006],
      [-0.048, 0.006, 0.006],
    ],
    gold,
  )
  for (const s of [-1, 1]) {
    // Raised quillons curl out then back toward the tip.
    forge(
      [
        [-0.004, 0, 0],
        [0.012, 0.015, 0.008, 0.013 * s],
        [0.029, 0.009, 0.006, 0.033 * s],
        [0.054, 0, 0, 0.038 * s],
      ],
      gold,
    )
    forge(
      [
        [0.021, 0, 0, 0.028 * s],
        [0.039, 0.005, 0.004, 0.029 * s],
        [0.063, 0, 0, 0.025 * s],
      ],
      [2, 3],
    )
    forge(
      [
        [0.006, 0.011, 0.004, 0, 0.005 * s],
        [0.043, 0.009, 0.004, 0, 0.006 * s],
        [0.106, 0, 0, 0, 0.005 * s],
      ],
      gold,
    )
    forge(
      [
        [0.003, 0, 0, 0, 0.011 * s],
        [0.024, 0.009, 0.004, 0, 0.012 * s],
        [0.054, 0, 0, 0, 0.01 * s],
      ],
      [2, 3],
    )
  }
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
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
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
        vec3 c=t<.5?vec3(.54,1.49,2.05):
               t<1.5?vec3(.014,.097,.23):
               t<2.5?vec3(.035,.94,1.8):
               t<3.5?vec3(.045,.35,.68):
               t<4.5?vec3(1.18,.82,.43):vec3(.46,.27,.104);
        float sink=fract(.63*clock+state.z+phase*.18)*1.45-.19;
        float shine=1.-smoothstep(.0,.084,abs(y-sink));
        c*=.74+.26*paint.z;
        c+=(.12+.45*paint.z)*shine*vec3(.68,.92,1.);
        c+=vec3(.42,1.,1.35)*(1.-smoothstep(0.,.095,reveal));
        gl_FragColor=vec4(c*state.y*mix(.76,1.,light),min(.98,gain)*smoothstep(0.,.05,reveal));
        #include <colorspace_fragment>
      }`,
  })
}
