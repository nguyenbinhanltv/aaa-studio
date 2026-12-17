import * as T from "three";
import { random } from "./textures.mjs";
import { shader } from "./shaders.mjs";
export function particles({
  count = 180,
  seed = 4,
  color = 0xffb545,
  mode = "spark",
} = {}) {
  const kind = ["spark", "ember", "crystal", "vortex"].indexOf(mode);
  if (kind < 0) throw Error("Unknown particle mode");
  const rng = random(seed),
    geo = new T.InstancedBufferGeometry();
  geo.copy(new T.PlaneGeometry(1, 1));
  geo.instanceCount = count;
  geo.setAttribute(
    "rand4",
    new T.InstancedBufferAttribute(
      Float32Array.from({ length: count * 4 }, rng),
      4,
    ),
  );
  const mat = shader(
    `
attribute vec4 rand4;varying vec2 v;varying float life;uniform float age,kind;
void main(){
v=uv;
float t=clamp(age/(.36+rand4.w*.74),0.,1.);
float a=rand4.x*6.283185;
float r=(1.-pow(1.-t,3.))*(.16+rand4.y*3.55);
float w=.005+.023*rand4.z;
float l=w*(kind<.5?(2.+rand4.y*7.)*(1.-t*.8):kind<1.5?1.:2.5);
if(kind>2.5){a+=t*5.;r=(1.-t)*(.5+2.5*rand4.y);}
vec2 dir=vec2(cos(a),sin(a));
vec3 p=vec3(dir*r,(rand4.z-.5)*r);
if(kind<2.5)p.y-=t*t*(kind<.5?.68:1.5);
vec4 eye=modelViewMatrix*vec4(p,1.);
vec2 axis=(mat3(modelViewMatrix)*vec3(dir,0.)).xy;axis/=max(.001,length(axis));
eye.xy+=axis*position.x*l+vec2(-axis.y,axis.x)*position.y*w;
life=(1.-t)*(.35+rand4.w);gl_Position=projectionMatrix*eye;
}`,
    `
varying vec2 v;varying float life;uniform vec3 tint;uniform float kind;
void main(){vec2 q=abs(v*2.-1.);float d=kind>1.5?q.x+q.y:length(q);
float mask=1.-smoothstep(.45,1.,d);
gl_FragColor=vec4(tint*1.5+vec3(.7*mask*mask),mask*life*.64);`,
    { age: 0, kind, tint: new T.Color(color) },
  );
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    seek(t) {
      mesh.visible = t >= 0 && t < 1.1;
      mat.uniforms.age.value = Math.max(0, t);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
