// Isolated linear-light VFX. BASE is an authored control, not shipped Studio art.
export const vertex = `
varying vec2 tex;
varying vec3 pLocal, pWorld, normalW;
void main(){
  tex=uv;
  pLocal=position;
  pWorld=(modelMatrix*vec4(position,1.)).xyz;
  normalW=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*vec4(pWorld,1.);
}`

const shared = `
varying vec2 tex;
varying vec3 pLocal, pWorld, normalW;
uniform float age, gain;
uniform vec3 anchor;
uniform vec2 resolution;
uniform sampler2D depthMap, sceneMap;
uniform int debugView;
const vec3 ice=vec3(.13,.76,1.65), hot=vec3(1.4,2.65,3.8), violet=vec3(.4,.18,1.2);
float band(float d,float width){
  float fw=max(fwidth(d)*.65,.0003);
  return 1.-smoothstep(width-fw,width+fw,abs(d));
}
float pulse(float x){return exp(-abs(x));}
float sq(float x){return x*x;}
float linearDepth(float z){return .05*32./(32.-z*(32.-.05));}
void emitLab(vec3 rgb,float cover,float field,float mask,vec3 n,float light){
  if(debugView==1)rgb=vec3(.5+.5*field);
  if(debugView==2)rgb=vec3(mask);
  if(debugView==3)rgb=.5+.5*n;
  if(debugView==4)rgb=vec3(light);
  gl_FragColor=vec4(max(rgb,vec3(0.))*gain,debugView==0?clamp(cover*gain,0.,1.):1.);
}
void main(){
  vec2 screen=gl_FragCoord.xy/resolution;
  float sceneZ=texture2D(depthMap,screen).r;
`

const effects={
  trail:`
  vec2 p=vec2(tex.x,(tex.y-.65)*.95);
  float s=tex.x, k=tex.y;
  float margin=smoothstep(0.,.22,s)*smoothstep(0.,.23,k)*(1.-smoothstep(.90,1.,k));
  float field=0., thread=0.;
  #if TIER > 0
    field=gradientNoise(vec2(s*9.-age*3.,k*12.));
    #if TIER > 1
      field+=.38*gradientNoise(vec2(s*22.+age*6.,k*48.));
    #endif
    float d=sdQuadraticBezier(p,vec2(-.05,-.33),vec2(.42,.28),vec2(1.1,.06));
    thread=pulse(d*96.)+band(k+.04*field-.54,.005)*.6;
  #endif
  float dist=k-.865-.014*field;
  float edge=band(dist,.014);
  float mist=pulse((k-.78)*5.)*max(.05,.65+field);
  float mask=margin*pow(s,.95);
  mask*=smoothstep(.2,.64,s+k*.12);
  mask*=1.-smoothstep(.945,1.,s);
  mask*=smoothstep(.09,.44,s+.16*field);
  #if TIER > 1
    // Three exposure taps on the animated pigment. Geometry stays on the authored pose.
    float dt=.5/15.;
    float lo=gradientNoise(vec2(s*9.-(age-dt)*3.,k*12.));
    float hi=gradientNoise(vec2(s*9.-(age+dt)*3.,k*12.));
    float centre=gradientNoise(vec2(s*9.-age*3.,k*12.));
    mist=pulse((k-.78)*5.)*max(.05,.65+(lo+2.*centre+hi)*.25);
    thread+=.45*pulse((k-.51+.09*field)*135.);
  #endif
  vec3 c=(hot*(edge*1.7+thread*.8)+ice*(pulse(dist*24.)+mist)+violet*pulse((k-.39)*7.)*.48);
  emitLab(c*mask,0.,field,mask,normalW,edge);
  `,
  crystal:`
  vec3 V=normalize(cameraPosition-pWorld);
  vec3 n=normalize(normalW);
  vec2 st=vec2(tex.x*5.,tex.y*3.);
  float field=0.,line=0.;
  #if TIER > 0
    vec3 g=gradientNoiseD(st*1.5);
    field=g.x;
    #if TIER == 1
      float phase=st.y+.6*st.x+field*.3;
      float aa=max(fwidth(phase)*.65,.0003);
      line=1.-smoothstep(.02-aa,.02+aa,abs(fract(phase)-.5));
    #else
      float d=voronoiBorder(st+field*.22,.87).x;
      line=band(d,.023)+.25*pulse(d*17.);
      n=normalize(n+vec3(g.y,0.,g.z)*.04);
    #endif
  #endif
  float fres=pow(1.-abs(dot(n,V)),3.);
  float spec=pow(max(dot(reflect(-V,n),normalize(vec3(.7,.8,.5))),0.),26.);
  float rim=band(tex.y-.80,.006);
  float shade=.17+.25*dot(n,normalize(vec3(-.3,1.,.4)))+.25*tex.y;
  vec3 transmission=texture2D(sceneMap,screen).rgb;
  #if TIER > 1
    vec2 offset=n.xy*.016;
    vec2 dst=clamp(screen+offset,vec2(.002),vec2(.998));
    float valid=step(gl_FragCoord.z,texture2D(depthMap,dst).r);
    transmission=mix(transmission,texture2D(sceneMap,dst).rgb,valid);
  #endif
  vec3 crystal=vec3(.015,.09,.24)+ice*shade*shade*.63+transmission*.55;
  crystal+=ice*(line*.40+rim*.46+fres*.72)+hot*(spec+.08*line*line);
  emitLab(crystal,.92,field,line,n,fres+spec);
  `,
  dissolve:`
  vec2 p=vec2((pLocal.x+pLocal.z*.68)*5.,pLocal.y*5.);
  float field=0.;
  #if TIER == 1
    field=gradientNoise(p);
  #elif TIER == 2
    vec2 a,b;
    field=warpedFbm(p,.63,3,a,b);
  #endif
  float cut=pLocal.y*.81+.5+.51*field-1.6*age+.23;
  float fw=max(.006,fwidth(cut));
  float mask=smoothstep(-fw,fw,cut);
  float edge=band(cut,.022)+pulse(cut*17.);
  vec3 n=normalize(normalW);
  float rim=pow(1.-abs(dot(n,normalize(cameraPosition-pWorld))),2.);
  vec3 c=(ice*(.26+.9*rim+.28*field)+violet*(.16+.12*pLocal.y))*mask;
  emitLab(c+edge*ice*.62,.65*mask,field,mask,n,edge);
  `,
  vortex:`
  vec3 rd=normalize(pWorld-cameraPosition);
  vec3 ro=cameraPosition-anchor;
  float b=dot(ro,rd), h=b*b-dot(ro,ro)+1.35*1.35;
  if(h<=0.)discard;
  float front=max(0.,-b-sqrt(h));
  float end=min(-b+sqrt(h),linearDepth(sceneZ)/max(.001,-(mat3(viewMatrix)*rd).z));
  if(end<=front)discard;
  const int steps=8+TIER*8;
  float ds=(end-front)/float(steps);
  vec3 L=vec3(0.),trans=vec3(1.);
  float field=0.;
  for(int i=0;i<steps;i++){
    vec3 q=ro+rd*(front+(float(i)+.5)*ds);
    float y=q.y+.84;
    float r=length(q.xz);
    float angle=atan(q.z,q.x+.00001)-age*8.+y*4.;
    float wave=sin(angle*2.);
    float curl=0.;
    #if TIER > 0
      curl=curlNoise(vec2(r*4.+age,y*3.-age)).x*.042;
    #endif
    float d=r-(.47+.20*y+.09*wave+curl);
    float window=smoothstep(.0,.18,y)*(1.-smoothstep(1.15,1.83,y))*(1.-smoothstep(1.13,1.34,length(q)));
    float tube=exp(-sq(d*9.)-sq(wave*3.9));
    float protect=mix(.23,1.,smoothstep(.0,.36,abs(q.y-.28)))*smoothstep(.0,.07,end-front);
    float density=window*protect*(.09*pulse(d*6.)+tube*1.9);
    field+=tube*window;
    volumeStep(L,trans,vec3(density*1.4),mix(violet,ice,smoothstep(.1,1.3,y))*density*3.2,ds);
  }
  emitLab(L,1.-trans.r,field*.6,1.-trans.r,normalW,L.g);
  `,
  impact:`
  vec2 p=tex*2.-1.;
  float r=length(p), radius=.11+.74*(1.-sq(1.-age));
  float field=0.,spokes=0.;
  #if TIER > 0
    field=gradientNoise(p*11.+age);
    float a=atan(p.y,p.x+.00001)*9.5493+30.;
    float h=hash12(vec2(mod(floor(a),60.),5.));
    spokes=pulse((fract(a)-.5)*16.)*smoothstep(.18,.39,r)*(1.-smoothstep(.42,.81,r+.22*h));
    #if TIER > 1
      field+=.34*gradientNoise(p*45.);
      float phase=2.*a+.21*field;
      // Angle wraps every 2π. Estimate its footprint from Cartesian coordinates.
      float aa=clamp(12.42*length(fwidth(p))/max(.001,r)+.14*fwidth(field),.0003,.49);
      float line=1.-smoothstep(.045-aa,.045+aa,abs(fract(phase)-.5));
      spokes+=.38*line*pulse((r-radius)*8.);
    #endif
  #endif
  float d=r-radius+field*.035;
  float core=band(d,.009)+.35*band(d+.053,.003);
  float f=core+pulse(d*32.)*.37;
  float mask=1.-smoothstep(.9,.992,r);
  vec3 c=hot*f*.62+ice*(spokes*.91+exp(-r*6.)*1.7)+violet*pulse((r-radius)*7.)*.47;
  #if TIER > 1
    vec2 dest=clamp(screen+(p/max(r,.00001))*pulse(d*22.)*.012,vec2(.002),vec2(.998));
    float safe=step(gl_FragCoord.z,texture2D(depthMap,dest).r);
    float warp=safe*pulse(d*16.);
    emitLab(c*mask+warp*texture2D(sceneMap,dest).rgb,warp,field,core,normalW,f+spokes);
  #else
    emitLab(c*mask,0.,field,core,normalW,f+spokes);
  #endif
  `
}

export function fragment(id,tier,lib){
  if(!Object.hasOwn(effects,id)||![0,1,2].includes(tier)||!lib)throw Error('Unknown shader variant')
  const depth=id==='vortex'?'':'if(gl_FragCoord.z>sceneZ)discard;'
  // Discard after derivatives so helper lanes still contribute at silhouettes.
  return '#define TIER '+tier+'\n'+lib+shared+effects[id]+depth+'\n}'
}

export const output=`
uniform sampler2D backgroundMap, fx;
varying vec2 vUv;
void main(){
  vec4 layer=texture2D(fx,vUv);
  gl_FragColor=vec4(texture2D(backgroundMap,vUv).rgb*(1.-layer.a)+layer.rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
