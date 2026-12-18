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
  float part=floor(v.y+.01), y=2.*(v.y-part), x=abs(p.x);
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  float facet=clamp(.51+.63*n.x+.25*n.y,0.,1.);
  vec3 azure=vec3(.018,.29,.96), aqua=vec3(.02,1.31,1.87);
  vec3 silver=vec3(1.34,2.43,2.7);
  float gleam=exp(-abs(y-.095*x+.92*clock-2.24)*27.);
  if(part<.5){
    // A clear, asymmetric blue plane with a bright cutting edge.
    float cut=smoothstep(.723,.766,x);
    float vein=noise(vec2(5.*p.x,14.*y-clock*1.9));
    float caustic=smoothstep(.46,.93,sin(31.*y-2.*x+vein*1.57));
    vec3 body=mix(vec3(.009,.046,.24),aqua,.015+.32*facet+.13*step(.5,v.x)+.073*caustic);
    color=mix(body,mix(azure,silver,.31+.58*facet),cut);
    color+=aqua*(.056*vein+gleam*.27+.12*band(p.x,.017));
    color+=silver*(.34*band(x-.963,.021)+.076*band(x-.742,.014));
    // Hollow frost drops decrease in size towards the point.
    float h=clamp((y-.277)*3.25,0.,1.);
    float t=fract((y-.27)*10.3);
    float tracery=x-(.165+.424*h)*sin(t*3.14159)*(.33+.93*t);
    color+=mix(aqua,silver,h)*band(tracery,.014)*.68*h*(1.-smoothstep(.53,.571,y));
    color*=.51+.45*smoothstep(.0,.35,y)+.19*gleam;
    color+=azure*.28*(1.-smoothstep(.0,.08,y));
  }else if(part<1.5){
    color=mix(vec3(.014,.17,.54),aqua,.52*facet);
    color+=silver*(.77*band(x-.928,.036)+.16*band(p.x,.051));
  }else if(part<2.5){
    color=mix(azure,silver,.13+.57*facet)+frost*.23*band(p.x,.063);
  }else{
    float u=part<3.5?y:1.-smoothstep(.402,.607,y);
    float crest=smoothstep(.04,.91,p.x);
    float shaft=band(p.x,.023)*(1.-smoothstep(.38,.96,u));
    color=mix(vec3(.006,.142,.58),aqua,.06+.46*facet);
    color+=silver*(.51*crest+.18*shaft+.18*band(x-.945,.037));
    color+=aqua*(.32*u+.18*sin(8.*u-clock*6.));
    color*=.61+.36*facet+.19*smoothstep(.45,.96,u);
  }
  alpha=.91+.09*phase;`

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
  float spine=.107*sin(x*7.)+.14*(a-.5)+.018*sin(27.*x+clock*2.);
  float d=abs(y-spine)-s*(.12+.6*cloud)*phase;
  float rim=band(d,.008);
  float wisp=pow(clamp(cloud+.28,0.,1.),3.);
  float border=exp(-abs(d)*8.);
  color=mix(ink,vec3(.1,.26,.54)*wisp,smoothstep(0.,.07,d));
  // Two wind-swept cloud lips, with the fine inside edge flowing in reverse.
  float fold=d+.079*sin(x*8.+clock)+.1*(c-.5);
  float filament=band(fold-.098,.004)+.46*band(fold+.096,.002);
  color+=cold*(.26*border*wisp+.32*rim)+frost*.66*band(d-.011,.003);
  color+=mix(blue,cold,b)*(.12+.66*wisp)*filament;
  color+=vec3(.14,.095,.46)*border*(1.-smoothstep(-.04,.02,d))*b;
  color+=cold*.39*pow(wisp,3.)*smoothstep(.02,.21,d);
  color+=gold*.65*band(y-spine,.002)*smoothstep(.4,.6,c);
  color+=frost*step(.997,hash(floor(q*63.)))*step(d,-.06);
  alpha=(1.-smoothstep(.01,.58,d))*(1.-smoothstep(.65,1.,abs(x)))*(1.-smoothstep(.64,1.,abs(y)));
`

export const slash = `
  float u=v.x, y=v.y;
  float grain=noise(vec2(u*11.-phase*3.,y*28.));
  float tail=smoothstep(phase*.75-.26,phase*.75+.05,u+grain*.14);
  float striation=noise(vec2(9.*u-phase*5.,y*54.));
  float hot=band(y-.75,.063)*(.59+.41*striation);
  color=mix(ink,blue,smoothstep(.34,.68,y)+.17*grain);
  color+=cold*(hot+.25*band(y-.24,.02))+frost*band(y-.82,.014);
  color+=gold*.83*band(y-.59,.012)*smoothstep(.21,.44,grain);
  color+=cold*pow(striation,5.)*.89;
  color*=1.-.86*smoothstep(.49,.74,striation)*step(y,.57);
  alpha=tail*smoothstep(0.,.19,y+grain*.25-.23)*(1.-smoothstep(.91,1.,y));
`

// Studio Nhật Luân (arts + eclipse-fx). Break the outer arcs into
// gilded sectors, leaving the face and hand clear inside the seal.
export const sunSeal = `
  float r=length(p), a=atan(p.y,p.x)+.18*clock;
  float mark=abs(fract(a*7.63944)-.5);
  float tick=band(mark,.026)*band(r-.87,.022);
  float rings=band(r-.92,.001)+band(r-.934,.002)+band(r-.813,.002)+tick;
  vec2 local=vec2((fract(a*3.81972)-.5)*.23,r-.871);
  float rune=band(abs(local.x)+abs(local.y)-.036,.002)+band(local.x,.001)*band(local.y,.043);
  float star=band(r*cos(mod(a,1.047198)-.523599)-.69,.0015)
            +band(r*cos(mod(a+.523599,1.047198)-.523599)-.69,.0015);
  float petal=pow(abs(cos(6.*a)),9.);
  color=mix(gold,frost,.68*petal);
  alpha=(.46*rings+.76*rune+.39*star)*smoothstep(.1,.6,cos(3.*a)+phase*1.75)
        +.14*exp(-abs(r-.87)*18.)*petal;
`

export const floorIce = `
  float r=length(p);
  float a=atan(p.y,p.x);
  float n=noise(p*8.);
  float b=noise(17.*p+n);
  // Bifurcate the cracks as the wave travels. Use integer angular counts
  // across the atan seam and clip veins with a ragged propagation front.
  float spoke=10.*a+.95*(n-.5)+1.35*(b-.5);
  float front=r-phase*.94+.075*(n-.5);
  float mainCrack=band(sin(spoke),.019);
  float fork=band(sin(spoke+4.2*r+1.4*b),.012)*smoothstep(.38,.71,n);
  float line=(mainCrack+.54*fork)*(1.-smoothstep(-.09,.01,front))*(.25+.75*b);
  float wave=band(front,.005)*smoothstep(.24,.63,b)+.34*band(front+.058,.004);
  float frostDust=exp(-abs(front)*13.)*smoothstep(.17,.84,b);
  float reflection=pow(max(0.,1.-abs(p.x+.19*p.y+.055*(b-.5))*5.),2.);
  float ripple=pow(noise(vec2(15.*p.x,92.*p.y-clock*6.)),3.);
  float wake=reflection*ripple*(1.-smoothstep(.13,.66,r))*phase;
  color=cold*(line+.24*wave)+blue*(.25+.8*n)+frost*(.36*wave+.28*frostDust);
  // Studio Băng Liên. Fold the outgoing front into six pointed petals.
  float lobe=1.-abs(sin(3.*a));
  float petal=r-phase*(.52+.31*lobe)+.025*(b-.5);
  float lace=(band(petal,.003)+.46*band(petal+.032,.002))*smoothstep(.2,.72,phase);
  color+=cold*wake*2.+mix(cold,gold,lobe*lobe)*lace*.69;
  alpha=.73*lace+1.42*wake+(1.-smoothstep(.42,1.,r))*(.44*line+wave*(b+.14)+.47*frostDust+exp(-4.*r));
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

// Streaks run along the descent axis, flanking the blade's dark fuller.
export const plunge = `
  float h=v.y;
  float x=abs(p.x)/( .11+.89*sqrt(h) );
  float grain=noise(vec2(p.x*51.,h*3.+clock*17.));
  float streak=band(x-.51,.009)+.44*band(x-.63,.004);
  float veil=exp(-abs(x-.51)*6.)*smoothstep(.24,.83,grain);
  color=mix(gold,cold,smoothstep(.13,.58,h))+frost*streak;
  alpha=(streak+.68*veil)*smoothstep(.0,.12,h)*(1.-smoothstep(.65,1.,h));
`

// Broken arcs on a flared 3D surface. Sample the cylinder around a
// closed circle to avoid a moving discontinuity at the UV seam.
export const shockFront = `
  float a=v.x*6.283185;
  vec2 dir=vec2(cos(a),sin(a));
  float chip=noise(dir*13.+phase*1.5);
  float curl=noise(dir*4.-phase*2.);
  float h=.21+.41*curl+.18*chip;
  float y=v.y-h;
  float lip=band(y,.012)+.46*band(y+.086,.005);
  float mist=exp(-abs(y)*7.)*smoothstep(.12,.75,chip);
  float tips=smoothstep(.57,.89,chip)*smoothstep(.0,.08,y)*(1.-smoothstep(.08,.25,y));
  color=mix(cold,frost,lip*.68)+blue*mist;
  alpha=(lip+.49*mist+.53*tips)*smoothstep(.12,.64,curl+.2*chip)
       *smoothstep(.0,.12,v.y)*(1.-smoothstep(.87,1.,v.y));
`

// A pointed, split nib rather than a symmetric lens star.
export const rupture = `
  float u=v.x;
  float y=abs(p.y);
  float w=(1.-u)*(.32+.68*smoothstep(.0,.21,u));
  float rim=1.-smoothstep(.0,.13,y-w);
  float split=band(y-.78*w-.14,.026)*(1.-smoothstep(.26,.84,u));
  color=mix(vec3(3.6,1.18,.135), frost, smoothstep(.34,.91,phase)*.77);
  alpha=(rim+.58*split)*smoothstep(.0,.21,u)*(1.-smoothstep(.35,1.,u));
`
