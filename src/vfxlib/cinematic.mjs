import * as T from "three";
import { shader } from "./shaders.mjs";
// Standalone final pass. Caller renders linear scene color to a separate target.
export function cinematic() {
  const scene = new T.Scene(),
    camera = new T.Camera(),
    geo = new T.PlaneGeometry(2, 2);
  const mat = shader(
    "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    `
varying vec2 v;uniform sampler2D image;uniform vec2 origin;uniform float aspect,domain,pulse,age;
void main(){
vec2 scale=vec2(aspect,1.),p=(v-origin)*scale;float r=length(p);
vec2 dir=p/max(r,.001);
float wave=exp(-pow(abs(r-age*.82)*26.,2.))*pulse;
vec2 q=clamp(v-dir/scale*wave*.023,.001,.999);
vec3 c=texture2D(image,q).rgb;
float radius=length((v-.5)*scale);
float halo=exp(-abs(radius-.31)*38.);
vec3 cold=vec3(.035,.24,.52);
c+=domain*cold*(halo*.42+.13*exp(-radius*3.));
c=mix(c,c*vec3(.48,.74,1.12),domain*smoothstep(.25,.69,radius));
c+=wave*cold*.36;
gl_FragColor=vec4(c,1.);`,
    {
      image: null,
      origin: new T.Vector2(0.5, 0.5),
      domain: 0,
      age: 0,
      pulse: 0,
      aspect: 1,
    },
    false,
  );
  mat.depthTest = mat.depthWrite = false;
  const quad = new T.Mesh(geo, mat);
  quad.frustumCulled = false;
  scene.add(quad);
  return {
    render(renderer, target, domain, age, origin) {
      if (renderer.getRenderTarget() === target)
        throw Error("Read-write feedback");
      const u = mat.uniforms;
      u.image.value = target.texture;
      u.aspect.value = target.width / target.height;
      u.domain.value = domain;
      u.origin.value.copy(origin);
      u.age.value = Math.max(0, age);
      u.pulse.value = age < 0 ? 0 : 1 - T.MathUtils.smoothstep(age, 0.04, 0.55);
      renderer.render(scene, camera);
    },
    dispose() {
      mat.dispose();
      geo.dispose();
    },
  };
}
