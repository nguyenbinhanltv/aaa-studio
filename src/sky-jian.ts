// Riding sword. Local +Z points forward, +Y is the surface under the soles.
// The plain blade and swept guard share one buffer.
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
          [0.12, 0.92],
          [0, 1],
          [-0.12, 0.92],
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
  // Silver edges and a blue glass core.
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
    [0, 1, 2, 3, 3, 2, 1, 0, 1, 2, 2, 1],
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
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { gain: { value: 1 }, flow: { value: 0 }, shimmer: { value: calm ? 0.32 : 1 } },
    vertexShader: `attribute float tone;
      varying vec3 data;
      void main(){
        vec3 n=normalMatrix*normal;
        data=vec3(tone,position.z,dot(n,normalize(vec3(.34,.68,.62))));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec3 data;uniform float gain,flow,shimmer;
      void main(){
        float t=data.x;
        vec3 c=t<.5?vec3(.37,1.06,1.61):t<1.5?vec3(.034,.42,.83):
               t<2.5?vec3(.009,.046,.146):t<3.5?vec3(.035,.88,1.51):
               t<4.5?vec3(1.23,.71,.29):vec3(.54,.28,.092);
        float wave=6.283185*(data.y*.31-flow);
        float crest=.5+.5*cos(wave);
        float flash=pow(crest,32.);
        float facet=.5+.5*sin(2.*wave+data.z*4.);
        c*=.67+.36*data.z+.13*facet;
        vec3 sheen=vec3(.29,.91,1.55);
        if(t>1.5 && t<2.5)c+=sheen*(.06+.17*crest);
        c+=shimmer*(t<3.5?1.:.42)*(sheen*.24*crest+vec3(.68,1.1,1.36)*flash*(.48+.52*smoothstep(.21,.64,abs(data.y))));
        gl_FragColor=vec4(c,gain);
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'Xiao · Ngự kiếm'
  mesh.renderOrder = 6
  mesh.visible = false
  style.pair(mesh)
  // Opaque facets occlude the far side. Keep the additive pass read-only.
  mesh.renderOrder = 4
  // One batch of soft edge halos, star glints and drifting ice motes.
  const lights = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: mat.uniforms,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float flow,shimmer;
      varying vec2 v;
      varying vec3 radiance;
      varying float sparkle;
      void main(){
        float i=float(gl_InstanceID),side=mod(i,2.)*2.-1.;
        float seed=fract(i*.618034+.32);
        float age=fract(flow+seed);
        float z=-1.26+2.99*fract(i*.381966+.135);
        float width=.183-.035*max(z,0.)-.14*max(z-.94,0.);
        float pulse=pow(.5+.5*cos(6.283185*(flow-seed)),5.);
        vec3 anchor=vec3(side*width,.055,z);
        float size=.065+.105*pulse;
        float gain=.18+1.28*pulse;
        sparkle=1.;
        if(i<12.){
          z=-1.2+.263*i;
          anchor=vec3(0.,.021,z);
          size=.39-.116*max(z,0.);
          sparkle=0.;
          gain=.19+.14*pulse;
        }else if(i<16.){
          anchor=i<14.?vec3(.367*side,.136,-1.16):vec3(.014*side,.022,1.72);
          size=.12+.081*pulse;
          gain=.45+1.18*pulse;
        }else if(i>26.){
          anchor+=vec3(side*(.045+.16*age),age*(.12+.3*seed),-.42*age);
          gain=sin(3.14159*age)*(.51+1.02*pulse);
          size=.029+.058*pulse;
        }
        vec4 eye=modelViewMatrix*vec4(anchor,1.);
        eye.xy+=position.xy*size;
        v=position.xy;
        radiance=gain*shimmer*mix(vec3(.08,.54,1.0),vec3(.52,.87,1.),sparkle);
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `
      uniform float gain;
      varying vec2 v;
      varying vec3 radiance;
      varying float sparkle;
      void main(){
        float r=length(v);
        vec2 d=abs(v);
        float ray=exp(-min(d.x,d.y)*44.)*pow(max(0.,1.-r),2.);
        float energy=mix(exp(-5.8*r*r),.42*exp(-12.*r*r)+2.8*ray+2.*exp(-91.*r*r),sparkle);
        gl_FragColor=vec4(radiance*energy,gain);
      }`,
    }),
    49,
  )
  lights.name = 'Ngự kiếm · Sương sáng'
  lights.frustumCulled = false
  lights.renderOrder = 6.2
  mesh.add(lights)
  return mesh
}
