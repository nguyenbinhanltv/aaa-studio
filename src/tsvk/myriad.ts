import * as T from 'three'

// Clip seconds at each editorial cut and seconds to play the preceding span.
// Consume straddled cuts exactly even on a long tick. Hit-stop supplies dt=0.
const beats = [
  [0.32, 0.48],
  [0.56, 1.29],
  [0.86, 0.38],
  [1.39, 0.32],
  [1.94, 0.48],
  [2.04, 0.18],
  [2.14, 0.078],
  [2.29, 0.34],
  [2.9, 0.8],
]
export const castSeconds = beats.reduce((sum, beat) => sum + beat[1], 0)
export function advanceHeaven(t: number, dt: number) {
  let start = 0
  for (const [end, seconds] of beats) {
    if (t < end) {
      const speed = (end - start) / seconds
      const remaining = (end - t) / speed
      if (dt < remaining) return t + dt * speed
      dt -= remaining
      t = end
    }
    start = end
  }
  return t + dt
}

// Instanced crossed blades, guard, grip and two tapered wakes in one draw.
// Ring and sky use separate transforms so the seal follows the caster only.
export function swordHost(ring: boolean, compact: boolean) {
  const geometry = new T.InstancedBufferGeometry()
  const vertices: number[] = [],
    indices: number[] = []
  function strip(kind: number, y0: number, y1: number, w0: number, w1: number) {
    const i = vertices.length / 3
    vertices.push(-w0, y0, kind, w0, y0, kind, -w1, y1, kind, w1, y1, kind)
    indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  }
  for (const face of [0, 1]) {
    strip(face, 0, 0.08, 0.001, 0.022)
    strip(face, 0.08, 0.7, 0.022, 0.032)
  }
  strip(2, 0.675, 0.719, 0.026, 0.054)
  strip(2, 0.719, 0.756, 0.054, 0.015)
  strip(2, 0.756, 0.968, 0.012, 0.008)
  strip(2, 0.968, 1, 0.021, 0.014)
  strip(3, 0.38, 2.95, 0.058, 0)
  strip(4, 0.72, 2.21, 0.025, 0)
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.instanceCount = ring ? 288 : compact ? 768 : 3072
  const material = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, gain: { value: 0 }, light: { value: 1 }, phase: { value: 0 } },
    defines: ring ? { CROWN: 1 } : {},
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float clock,phase;
      varying vec3 tint;
      varying float opacity;
      float hash(float n){return fract(sin(n*87.57)*4375.23);}
      void main(){
        float id=float(gl_InstanceID), row=floor(id/96.);
        float u=hash(id+3.),v=hash(id+12.),kind=position.z;
        vec3 tip,axis;
        float size, energy, speed;
        #ifdef CROWN
          float a=6.283185*(id+row*.34)/96.+clock*(.21-.19*row);
          axis=vec3(cos(a),sin(a),0.);
          tip=axis*(.45+.27*row+.12*phase)+vec3(0.,0.,-.2*row);
          size=(.135+.075*row)*(.79+.21*cos(a*12.));
          energy=.69-.17*row;
          speed=.11;
        #else
          float t=clock-.685;
          float lane=mod(id,96.)/95.;
          float angle=.068+3.006*lane+.054*sin(lane*47.+clock*2.)+.033*sin(row*2.3+clock*2.);
          float age=(t-.024*mod(row,8.)-.188*floor(row/8.)-.085*u)/.718;
          float travel=clamp(age,0.,1.);
          float radius=(1.-travel*travel)*(.76+.24*v);
          vec3 origin=vec3(cos(angle)*15.,sin(angle)*10.2,-2.-6.*u);
          vec3 bend=vec3(2.5*sin(row*.62+clock),1.26,-.68);
          vec3 path=origin+bend*(1.-radius);
          axis=normalize(origin+bend*(1.-2.*radius));
          tip=vec3(0.,1.24,0.)+path*radius;
          size=(.46+.89*u)*(.69+.31*radius);
          energy=(.104+.39*v*v)*smoothstep(-.44,.02,age)*(1.-smoothstep(.78,1.,travel));
          speed=.52+1.51*travel*travel;
          // Recycle the outgoing ranks as parallel downstrokes framing the greatsword.
          if(phase>.5){
            float fall=(clock-1.895-.22*u)*5.1;
            float h=8.1*(1.-fall);
            float lateral=sign(lane-.5)*(1.23+abs(lane-.5)*13.);
            axis=normalize(vec3(.282+.075*(v-.5),1.,-.095));
            tip=vec3(lateral+.282*h,h,-.72-4.2*v);
            energy=(.2+.43*v)*smoothstep(0.,1.35,h);
            speed=1.21;
            size=.74+.94*u;
          }
        #endif
        vec3 lateral=normalize(cross(axis,vec3(0.,0.,1.)));
        float x=position.x,y=position.y;
        if(kind==1.) lateral=cross(axis,lateral);
        if(kind>=3.){
          float offset=kind==4.?-.08:.0;
          x+=offset*(y-.7);
          y=.56+(y-.56)*speed;
        }
        vec3 pos=tip+size*(axis*y+lateral*x);
        tint=mix(vec3(.11,.84,1.95),vec3(1.65,2.28,2.6),v);
        if(kind==2.) tint=vec3(.18,.47,.85);
        #ifndef CROWN
          tint*=vec3(.64,.86,1.12)*(1.37-.71*position.y);
        #endif
        if(kind>=3.) tint=kind==3.?vec3(.06,.51,1.38):vec3(.46,.97,1.68);
        opacity=energy*(kind<3.?1.:.43*speed*(1.-position.y/3.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying float opacity;
      uniform float light,gain;
      void main(){gl_FragColor=vec4(tint*light,opacity*gain);}
    `,
  })
  material.forceSinglePass = true
  return new T.Mesh(geometry, material)
}

// Integrate a tilted shaft field through the back half of the arena.
// The plane bounds the sampled volume. Opaque actors occlude the pass.
export const shafts = `
  vec3 ray=normalize(mat3(viewMatrix)*(cameraPosition-world));
  vec3 samplePos=vec3(p.x*7.,p.y*4.5+3.,-3.);
  float fog=0.;
  for(int i=0;i<8;i++){
    vec3 q=samplePos+ray*(float(i)+.5)*.345;
    float s=q.x+.33*(q.y-1.24)+q.z*.14;
    float width=.62+.25*max(0.,q.y);
    float lane=s/width;
    float density=pow(.5+.5*cos(9.*lane+.17*q.z+clock),6.);
    fog+=(.19+density)*exp(-abs(lane)*.89);
  }
  color=mix(blue,cold,phase);
  alpha=.137*fog*(1.-smoothstep(.69,1.,abs(p.x)))*(1.-smoothstep(.71,1.,abs(p.y)))
        *smoothstep(.0,1.2,world.y);
`

// Resonating threads under the casting hand.
export const strings = `
  float lane=p.y*5.4-.28*p.x*p.x;
  float strand=band(cos(lane*3.141593),.049);
  float pluck=exp(-abs(p.x+phase*1.85-.68)*12.);
  color=mix(cold,frost,pluck);
  alpha=(strand*.56+.16*pluck)*(1.-smoothstep(.37,.98,abs(p.x)))*(1.-smoothstep(.35,.95,abs(p.y)));
`
