import * as T from 'three'
import { celestialGLSL, convergenceGLSL } from '../thien-quang/effect.mjs'

// Keep V2's display-space math local to the glyph and combat volume. Convert
// the result back to linear before the game's bloom and ACES pass.
function celestialMaterial(library: string, body: string, additive = false) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
    uniforms: { clock: { value: 0 }, gain: { value: 0 }, phase: { value: 0 }, light: { value: 1 } },
    vertexShader: `
      varying vec2 local;
      varying float altitude;
      void main(){
        local=uv-.5;
        altitude=(modelMatrix*vec4(position,1.)).y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 local;
      varying float altitude;
      uniform float clock,gain,phase,light;
      ${library}
      void main(){
        vec3 c=vec3(0.);
        float coverage=1.;
        ${body}
        vec3 linearRGB=pow(clamp(c,0.,1.62),vec3(2.2));
        gl_FragColor=vec4(linearRGB*light,gain*coverage);
      }`,
  })
}

export function sealMaterial() {
  return celestialMaterial(
    celestialGLSL,
    `
    float r=length(local);
    float t=clock*1.9;
    vec3 gold=vec3(1.,.81,.46);
    float crest=glyph(local,.59+t*.38);
    float bevel=glyph(local*.73,-.54-t*.29);
    float filaments=pow(abs(cos(atan(local.y,local.x)*3.+t)),16.);
    c=gold*(1.62*crest+.72*flare(local)) + ice*(.96*bevel+.33*filaments*exp(-r*7.));
    c+=lilac*dust(local,t)*.58;
    coverage=1.-S(.37,.5,r);
  `,
    true,
  )
}

// phase = V2 source frame. The 3D target is the origin of each fragment.
// Advance both ink exposures on the action clock, never on the render count.
export function convergenceMaterial() {
  return celestialMaterial(
    convergenceGLSL,
    `
    vec2 q=local*vec2(1.777778,1.);
    float f=phase;
    float r=length(q);
    float edgeMask=1.-S(.31,.5,max(abs(local.x),abs(local.y)));
    // Fade before this camera-facing volume intersects the arena floor.
    float foot=S(.025,.94,altitude);
    if(edgeMask*foot<.001) discard;
    if(f<450.){
      float s=S(388.,403.,f);
      vec2 origin=mix(vec2(-.024,-.12),vec2(.025,-.185),s);
      float n=cloud(q*3.8+vec2(clock*.58,-clock*.42));
      c=launch(q+origin,f,n);
      c*=1.-.28*S(418.,433.,f);
      c+=lilac*dust(q,clock)*.53;
    }else if(f<510.){
      // Paired chisel shapes from 460–473. Follow the tip as it moves on V2's grid.
      float stepIndex=floor((f-460.)*.5);
      vec2 tip=vec2(108.+.63*stepIndex,88.+1.55*stepIndex);
      vec2 uv=vec2(tip.x/208.,1.-tip.y/117.)+q*vec2(.5625,1.);
      float strokeInk=ink(uv,f).r;
      c=mix(vec3(.025,.038,.105),vec3(.86,.95,1.),clamp(strokeInk,0.,1.));
      c+=ice*line(q.y-.63*q.x,.002)*.49;
    }else{
      // Refracted cyan release and broken glass, from V2 frames 554–628.
      float u=clamp((f-554.)/74.,0.,1.);
      float n=cloud(rot(r*3.-u*2.)*q*6.+vec2(u,0.));
      vec2 cell=rot(u*.7)*q*(11.-u*4.);
      vec2 shard=rot(6.*hash(floor(cell)))*(fract(cell)-.5);
      float edge=abs(shard.x)+.21*abs(shard.y);
      float glass=(1.-S(.042,.058,edge))*step(.65,hash(floor(cell)+4.));
      float crack=abs(fract(n*4.+r*2.-u)-.5);
      vec2 h=rot(-.83)*q;
      c=(ice*pow(n,4.)*3.6+blue*n)*exp(-r*2.6);
      c+=ice*flare(q)*(1.46-u)+lilac*dust(q*1.45,clock)*1.7;
      c+=(ice*glass+blue*line(crack,.012))*S(.27,.56,n)*S(.12,.38,r);
      c+=ice*line(h.y,.004)+blue*.38*exp(-abs(h.y)*9.);
      c+=vec3(.9,.95,1.)*glyph(q*(1.63-u),2.3+u)*.81;
    }
    // Leave the contact to the physical gold spark. Let the blue energy
    // pick up intensity farther out, especially after the blade retracts.
    float ring=S(.048,.27,r);
    c*=mix(.61,1.,ring);
    coverage=edgeMask*foot*(.57+.43*ring);
  `,
  )
}
