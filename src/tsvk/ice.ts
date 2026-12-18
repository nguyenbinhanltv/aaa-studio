import * as T from 'three'

// Linear light in the game's HDR pass. Alpha is coverage, not emissive energy.
export function iceMaterial(body: string, additive = false) {
  const m = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, gain: { value: 0 }, phase: { value: 0 }, light: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: `
      varying vec2 v;
      varying vec3 world;
      void main(){
        v=uv;
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        world=(modelMatrix*p).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      varying vec3 world;
      uniform float clock,gain,phase,light;
      const vec3 ink=vec3(.002,.007,.037), blue=vec3(.025,.17,.52);
      const vec3 cold=vec3(.12,1.3,2.2), frost=vec3(1.8,3.,3.5), gold=vec3(3.,1.56,.39);
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float band(float d,float w){return 1.-smoothstep(w,w+max(.0005,fwidth(d)),abs(d));}
      void main(){
        vec2 p=v*2.-1.;
        vec3 color=ink;
        float alpha=1.;
        ${body}
        gl_FragColor=vec4(color*light,clamp(alpha*gain,0.,1.));
      }`,
  })
  m.forceSinglePass = true
  return m
}

export const edge = `
  float x=abs(p.x), y=v.y;
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  float facing=abs(dot(n,normalize(cameraPosition-world)));
  float facets=step(.53,fract(y*6.3+x*.44));
  float shine=band(fract(y*1.8+x*.21-clock*1.74)-.5,.025);
  float trim=band(x-.84,.075);
  float deep=abs(fract(y*4.2-x*.64)-.5);
  color=mix(ink,blue,.04+.18*facets+.21*step(.5,v.x));
  color+=phase*vec3(.027,.17,.27)*smoothstep(.13,.42,deep)*step(.12,x);
  color+=phase*vec3(.16,.41,.6)*band(deep-.2,.006)*step(.6,x);
  color+=cold*(.19*shine+.36*pow(1.-facing,3.)+trim*.46);
  color+=frost*.53*band(x-.935,.018);
  float etch=abs(fract(y*7.7+x*.38)-.5);
  color=mix(color,gold*.63,clamp(band(x,.035)+.48*band(etch,.015)*step(x,.33)*phase,0.,1.));
  color+=cold*(1.-smoothstep(.01,.2,y));
  color+=cold*.36*(1.-phase)*smoothstep(.48,.88,x);
  alpha=.97;`

// Frost eruptions refract as broken angular planes, without the sword's gold etching.
export const crystalBody = `
  float x=abs(p.x), y=v.y;
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  float side=abs(dot(n,normalize(vec3(.26,.7,.5))));
  float chip=step(.45,fract(y*3.8+.64*x));
  color=mix(vec3(.015,.084,.22),vec3(.34,.96,1.22),side*side+.18*chip);
  color+=vec3(.18,.47,.55)*step(.5,v.x);
  color+=cold*.34*band(x-.91,.025);
  color+=frost*(.44*band(y+.12*x-.43,.017)+.6*(1.-smoothstep(0.,.21,y)));
  alpha=.91;
`

export const skySplit = `
  float x=p.x, y=p.y;
  vec2 q=vec2(6.*x,2.8*y);
  float a=noise(q+clock*.7);
  float b=noise(q*2.4+a*2.-clock*.9);
  float c=noise(q*6.7+b*2.);
  float cloud=.54*a+.31*b+.15*c;
  float s=1.-smoothstep(.04,1.,abs(x));
  float spine=.08*sin(x*7.)+.1*(a-.5);
  float d=abs(y-spine)-s*(.12+.47*cloud)*phase;
  float rim=band(d,.008);
  float wisp=pow(clamp(cloud+.28,0.,1.),3.);
  float border=exp(-abs(d)*8.);
  color=mix(ink,vec3(.1,.26,.54)*wisp,smoothstep(0.,.07,d));
  color+=cold*(.32*border*wisp+.48*rim)+frost*band(d-.011,.002);
  color+=gold*.65*band(y-spine,.002)*smoothstep(.4,.6,c);
  color+=frost*step(.997,hash(floor(q*63.)))*step(d,-.06);
  alpha=(1.-smoothstep(.01,.58,d))*(1.-smoothstep(.65,1.,abs(x)))*(1.-smoothstep(.64,1.,abs(y)));
`

export const slash = `
  float u=v.x, y=v.y;
  float grain=noise(vec2(u*11.-phase*3.,y*28.));
  float tail=smoothstep(phase*.75-.26,phase*.75+.05,u+grain*.14);
  float hot=band(y-.77,.078);
  color=mix(ink,blue,smoothstep(.34,.68,y)+.17*grain);
  color+=cold*(hot+.25*band(y-.24,.02))+frost*band(y-.82,.014);
  color+=gold*.62*band(y-.6,.014);
  alpha=tail*smoothstep(0.,.19,y+grain*.25-.23)*(1.-smoothstep(.91,1.,y));
`

export const floorIce = `
  float r=length(p);
  float a=atan(p.y,p.x);
  float n=noise(p*8.);
  float b=noise(17.*p+n);
  float crack=sin(a*10.+(n-.5)*3.+b);
  float front=r-phase*.94+.06*(n-.5);
  float line=band(crack,.013)*(1.-smoothstep(-.09,.01,front))*(.25+.75*b);
  float wave=band(front,.005)*smoothstep(.24,.63,b)+.34*band(front+.058,.004);
  color=cold*(line+.23*wave)+blue*(.25+.8*n)+frost*.34*wave;
  alpha=(1.-smoothstep(.42,1.,r))*(.44*line+wave*(b+.14)+exp(-4.*r));
`

export const flare = `
  float r=length(p);
  float angle=atan(p.y,p.x);
  float rays=pow(abs(cos(angle*6.+.8*sin(angle*5.))),18.);
  float axis=band(p.y,.003)*.9+band(p.x,.002)*.36;
  float star=exp(-r*10.)+rays*exp(-r*6.)+axis;
  color=mix(gold,frost,phase);
  alpha=(star+.06*exp(-r*3.))*(1.-smoothstep(.07,1.,r));
`

export const pressure = `
  float d=abs(p.y+.19*sin(v.x*4.)*v.x);
  float n=noise(vec2(v.x*4.-clock*5.,d*34.));
  float width=v.x*(.11+n*.79);
  color=mix(cold,frost,band(d,.06*v.x));
  alpha=(smoothstep(0.,.12,width-d)+.35*band(d-width-.12,.014))*(1.-smoothstep(.42,1.,v.x));
`
