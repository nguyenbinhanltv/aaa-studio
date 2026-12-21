import * as T from "three";
import { noise } from "../../../../packages/renderer/world";
export function frequencyRing() {
  const phase = { value: 0 },
    mode = { value: 0 };
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: T.AdditiveBlending,
    uniforms: { phase, mode },
    vertexShader:
      "varying vec2 st;void main(){st=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      noise +
      `
 varying vec2 st;uniform float phase,mode;
 void main(){
 float radius=length(st),a=atan(st.y,st.x),time=phase*6.28;
 float size=.85*(2.2-1.2*phase);
 float d=abs(radius-size);
 float grain=noise2(st*31.+time);
 float core=1.-smoothstep(.003,.014,d);
 float halo=exp(-d*18.)*grain;
 float teeth=smoothstep(.75,.98,cos(64.*a+time))*(1.-smoothstep(.008,.057,abs(radius-size-.054)));
 float fringe=abs(radius-size-.085-.05*(grain-.5));
 float split=step(.09,sin(a*6.+time));
 float detail=teeth+split*.57*exp(-fringe*87.);
 float fixedRing=exp(-abs(radius-.85)*120.)+exp(-abs(radius-.81)*140.)*split;
 float sector=floor(a*9.);float h=hash(vec2(sector,23.));
 float arc=abs(fract(a*9.)-.5)*radius;
 float spark=max(0.,1.-length(vec2(arc*100.,(radius-size-.58*fract(h-phase*1.6))*14.)));
 vec3 gold=vec3(2.9,1.39,.125);
 vec3 c=mode>.5?gold*(halo+detail+fixedRing+spark*2.)+vec3(6.,3.7,1.26)*core:vec3(4.,.035,.06)*(halo+core+detail)*(.74+.24*sin(time*4.));
 gl_FragColor=vec4(c,1.);
 }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(5.2, 5.2), mat);
  mesh.renderOrder = 7;
  return { telegraph: mesh, phase, mode };
}
