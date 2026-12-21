import * as T from "three";
import { shader, plane } from "./shaders.mjs";
import { particles } from "./particles.mjs";
export function impact(tex, color = 0xffac42, seed = 17) {
  const mesh = new T.Group(),
    sparks = particles({ color, seed, count: 96 });
  const geo = new T.PlaneGeometry(4, 4);
  const mat = shader(
    plane,
    `
varying vec2 v;uniform float t;uniform sampler2D atlas;uniform vec3 tint;
vec2 tile(float i){return (vec2(mod(i,4.),floor(i*.25))+v)/vec2(4.,2.);}
void main(){
vec2 p=v-.5;float r=length(p);
float f=min(7.,t*19.);vec2 m=mix(texture2D(atlas,tile(floor(f))).rg,texture2D(atlas,tile(min(7.,floor(f)+1.))).rg,fract(f));
float star=exp(-abs(p.y)*180.-abs(p.x)*7.)+exp(-abs(p.x)*160.-abs(p.y)*16.);
float flash=(star*1.55+exp(-r*26.))*exp(-t*12.);
float shock=(m.x*.63+m.y*.14)*(1.-smoothstep(.04,.46,t));
gl_FragColor=vec4(tint*(shock+flash)+vec3(flash*.95),1.);`,
    { atlas: tex.atlas, tint: new T.Color(color), t: 0 },
  );
  const burst = new T.Mesh(geo, mat);
  mesh.add(burst, sparks.mesh);
  mesh.visible = false;
  return {
    mesh,
    seek(age, confirmed = true) {
      mesh.visible = confirmed && age >= 0 && age < 1.1;
      burst.visible = age < 0.46;
      mat.uniforms.t.value = Math.max(0, age);
      sparks.seek(age);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      sparks.dispose();
    },
  };
}
