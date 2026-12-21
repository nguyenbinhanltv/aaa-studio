import { spiritRanks } from '../../../projects/studio-demo/content/vfx/spirit-jian'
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

// The close seal and the distant volleys retain separate transforms.
export function swordHost(ring: boolean, compact: boolean) {
  const geometry = spiritRanks(ring)
  geometry.instanceCount = ring ? 288 : compact ? 768 : 3072
  const material = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, gain: { value: 0 }, light: { value: 1 }, phase: { value: 0 } },
    defines: ring ? { CROWN: 1 } : {},
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute float part;
      uniform float clock,phase;
      varying vec3 tint;
      varying float opacity;
      varying vec2 polish;
      #ifdef CROWN
        varying vec3 star;
      #endif
      float hash(float n){return fract(sin(n*87.57)*4375.23);}
      void main(){
        float id=float(gl_InstanceID), row=floor(id/96.);
        float u=hash(id+3.),v=hash(id+12.),kind=part;
        vec3 tip,axis;
        float size, energy, speed;
        #ifdef CROWN
          float a=6.283185*(id+row*.34)/96.+clock*(.21-.19*row);
          axis=vec3(cos(a),sin(a),0.);
          tip=axis*(.45+.27*row+.12*phase)+vec3(0.,0.,-.2*row);
          size=(.135+.075*row)*(.79+.21*cos(a*12.));
          energy=.93-.115*row;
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
            energy=(.25+.52*v)*smoothstep(0.,1.35,h)*mix(.48,1.,smoothstep(1.23,3.9,abs(lateral)));
            speed=.88+.23*smoothstep(0.,4.,h);
            size=.74+.94*u;
          }
        #endif
        // Face the eye of the hilt towards the viewer without moving the tip.
        vec3 eye=normalize(cameraPosition-(modelMatrix*vec4(tip,1.)).xyz);
        vec3 viewLocal=eye*mat3(modelMatrix);
        vec3 lateral=cross(axis,viewLocal);
        if(dot(lateral,lateral)<.00001) lateral=cross(axis,vec3(0.,0.,1.));
        lateral=normalize(lateral);
        vec3 depth=cross(lateral,axis);
        float x=position.x,y=position.y;
        bool wake=kind>=4. && kind<6.;
        float along=y;
        #ifdef CROWN
          along=1.-y;
          star=vec3(0.);
          if(kind==6.){
            float glint=pow(.5+.5*cos(5.*a+row*2.1-clock*16.+v*1.8),16.);
            star=vec3(position.xy,1.);
            float extent=(.055+.245*glint)*(.74+.26*v);
            x=position.x*extent;
            y=.88+.09*u+position.y*extent;
            energy*=glint;
          }
        #endif
        // Continuous moving reflection, staggered around the three rings.
        polish=vec2(along-fract(clock*1.85+.39*u+id/96.)*1.54+.25,kind);

        if(wake){
          // Leave the hollow guard clear of the two energy trails.
          x+=(kind==5.?-.077:.016)*(y-.7);
          y=.87+(y-.48)*speed;
        }
        vec3 pos=tip+size*(axis*y+lateral*x+depth*position.z);
        vec3 silver=vec3(.63,1.46,2.12);
        vec3 blue=vec3(.036,.41,.96);
        vec3 gold=vec3(1.58,1.06,.49);
        tint=kind<.5?silver:kind<1.5?blue:kind<2.5?gold:vec3(.12,.96,1.55);
        tint*=.88+.2*v;
        opacity=energy;
        #ifdef CROWN
          if(kind==6.)tint=vec3(1.7,3.1,4.);
          else tint*=mix(.78,1.1,smoothstep(.35,.91,y));
        #else
          if(wake){
            tint=kind==4.?vec3(.06,.51,1.38):vec3(.46,.97,1.68);
            opacity*=.38*speed*(1.-position.y/3.)*(phase>.5?.69:1.);
          }else{
            tint*=1.36-.45*y;
            opacity*=1.38;
          }
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying float opacity;
      varying vec2 polish;
      #ifdef CROWN
        varying vec3 star;
      #endif
      uniform float light,gain;
      void main(){
        vec3 color=tint;
        float coverage=opacity*gain;
        #ifdef CROWN
          if(star.z>.5){
            vec2 d=abs(star.xy);
            float r=length(d);
            float ray=exp(-min(d.x,d.y)*29.)*pow(max(0.,1.-r),2.);
            coverage*=min(1.,2.4*ray+.52*exp(-6.*r*r));
          }
        #endif
        if(polish.y<4.){
          float edge=1.-smoothstep(.012,.18,abs(polish.x));
          color+=vec3(.83,1.36,1.69)*edge*edge;
        }
        gl_FragColor=vec4(color*light,coverage);
      }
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
