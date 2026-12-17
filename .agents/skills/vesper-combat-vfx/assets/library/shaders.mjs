import * as T from "three";
export const output = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
export function shader(vertexShader, fragment, values = {}, add = true) {
  return new T.ShaderMaterial({
    uniforms: Object.fromEntries(
      Object.entries(values).map(([k, value]) => [k, { value }]),
    ),
    vertexShader,
    fragmentShader: fragment + "\n" + output + "\n}",
    transparent: add,
    depthWrite: !add,
    blending: add ? T.AdditiveBlending : T.NormalBlending,
    side: add ? T.DoubleSide : T.FrontSide,
    forceSinglePass: true,
  });
}
export const plane = `varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export function energy(tex, color = 0x46dcff) {
  return shader(
    `
varying vec3 N,V,P;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);N=normalMatrix*normal;V=-p.xyz;P=position;gl_Position=projectionMatrix*p;}`,
    `
varying vec3 N,V,P;uniform sampler2D field,ramp;uniform float age,cut;uniform vec3 tint;
void main(){
vec2 st=P.xy*.36+P.z*vec2(.12,.23);
vec2 flow=texture2D(field,st+vec2(.03,-.08)*age).rg-.5;
float n=texture2D(field,st+flow*.33+vec2(0.,age*.09)).r;
float d=n-cut;if(d<0.) discard;
float edge=1.-smoothstep(0.,.047,d);
float f=pow(1.-clamp(dot(normalize(N),normalize(V)),0.,1.),2.3);
vec3 g=texture2D(ramp,vec2(clamp(.06+n*.31+f*.7,0.,1.),.5)).rgb;
float vein=1.-smoothstep(.002,.032,abs(n-.58));
gl_FragColor=vec4(tint*(g.g*1.6+vein*.36+edge*2.)+vec3(g.b*.55+edge*.65),1.);`,
    {
      field: tex.field,
      ramp: tex.ramp,
      tint: new T.Color(color),
      age: 0,
      cut: -0.1,
    },
    false,
  );
}
