// Riding sword. Local +Z points forward, +Y is the surface under the soles.
// The plain blade and swept guard share one buffer.
import * as T from 'three'
import type { BladeStyleConfig } from '../../../../packages/vfx/blade-style'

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
      [-0.84, 0, 0],
      [-0.69, 0.106, 0.033, 0, 0.01],
      [-0.52, 0.146, 0.036, 0, 0.01],
      [-0.29, 0.148, 0.036, 0, 0.011],
      [0.31, 0.133, 0.034, 0, 0.011],
      [0.76, 0.101, 0.028, 0, 0.009],
      [1.23, 0.066, 0.021, 0, 0.006],
      [1.61, 0.028, 0.012, 0, 0.003],
      [1.82, 0, 0],
    ],
    [0, 1, 2, 3, 3, 2, 1, 0, 1, 2, 2, 1],
    true,
  )
  // Slender crystal tang and one swept quillon on each side.
  loft(
    [
      [-1.32, 0, 0],
      [-1.19, 0.036, 0.025],
      [-1.07, 0.021, 0.021],
      [-0.72, 0.039, 0.031],
      [-0.59, 0, 0],
    ],
    [1, 2, 1, 2],
  )
  for (const side of [-1, 1]) {
    loft(
      [
        [-1.08, 0, 0, side * 0.257, 0.078],
        [-0.92, 0.016, 0.012, side * 0.213, 0.054],
        [-0.78, 0.034, 0.021, side * 0.145, 0.029],
        [-0.69, 0.042, 0.024, side * 0.072, 0.026],
        [-0.54, 0, 0, side * 0.026, 0.033],
      ],
      [0, 1, 2, 1],
    )
  }
  loft(
    [
      [-0.92, 0, 0, 0, 0.033],
      [-0.738, 0.064, 0.033, 0, 0.046],
      [-0.49, 0, 0, 0, 0.045],
    ],
    [4, 5, 4, 5],
  )
  loft(
    [
      [-0.86, 0, 0, 0, 0.054],
      [-0.735, 0.039, 0.028, 0, 0.063],
      [-0.57, 0, 0, 0, 0.055],
    ],
    [3, 1, 3, 1],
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
        float width=.142-.055*max(z,0.)-.06*max(z-1.1,0.);
        float pulse=pow(.5+.5*cos(6.283185*(flow-seed)),5.);
        vec3 anchor=vec3(side*width,.055,z);
        float size=.043+.079*pulse;
        float gain=.18+1.28*pulse;
        sparkle=1.;
        if(i<12.){
          z=-1.2+.263*i;
          anchor=vec3(0.,.021,z);
          size=.28-.091*max(z,0.);
          sparkle=0.;
          gain=.135+.12*pulse;
        }else if(i<15.){
          anchor=i<14.?vec3(.22*side,.065,-.95):vec3(0.,.021,1.74);
          size=.084+.062*pulse;
          gain=.45+1.18*pulse;
        }else if(i>19.){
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
    30,
  )
  lights.name = 'Ngự kiếm · Sương sáng'
  lights.frustumCulled = false
  lights.renderOrder = 6.2
  mesh.add(lights)
  return mesh
}
