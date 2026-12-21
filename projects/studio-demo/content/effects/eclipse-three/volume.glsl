// World-space ray intersections. RGB here is display-referred.
uniform sampler2D field;
uniform float saturation,frame, strength, sizeFactor, flashMode, detail, clean;
uniform vec3 sun, moon, anchor;
uniform float radius, disk, blast;
varying vec3 ray;
#define S smoothstep
#define C(x) clamp(x,0.,1.)
#define tau 6.283185307
float t;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float n(vec2 p){return texture2D(field,p/256.).r;}
float noise3(vec3 p){
 vec3 i=floor(p),w=fract(p);w=w*w*(3.-2.*w);
 vec2 q=i.xy+vec2(37.,17.)*i.z+w.xy;
 vec2 a=texture2D(field,(q+.5)/256.).rg;
 return mix(a.x,a.y,w.z);
}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float fb(vec2 p){
 float v=0.,a=.51;
 for(int i=0;i<6;i++){v+=a*n(p);p=mat2(1.62,1.23,-1.23,1.62)*p+6.9;a*=.505;}
 return v;
}
float gas(vec3 p){
 return .52*noise3(p)+.27*noise3(2.1*p+8.)+.14*noise3(4.35*p)+.07*noise3(9.2*p);
}
float band(float d,float w){return w/(w+abs(d));}
vec3 fire(float d){
 return mix(mix(mix(vec3(0.),vec3(.63,.155,.037),S(0.,.45,d)),vec3(1.,.65,.16),S(.29,.95,d)),vec3(1.,.972,.88),S(.75,1.55,d));
}
vec3 gold=vec3(1.,.53,.16),blue=vec3(.11,.53,1.),violet=vec3(.515,.229,1.);
vec3 sky(vec3 d){
 vec2 uv=d.xz/(1.+d.y*.65);
 vec3 q=d*4.+vec3(t*.032,0.,0.);
 float a=gas(q+gas(q*1.75)),b=gas(q*2.25+2.*a);
 float v=pow(C(a*.69+b*.54),3.);
 vec3 c=vec3(.029,.038,.057)+vec3(.52,.54,.64)*v;
 float k=abs(d.x)>abs(d.z)?d.z/d.x:d.x/d.z;
 float ridges=fb(uv*7.+7.)*.12+.085*fb(uv*23.);
 for(int j=0;j<3;j++){
   float l=float(j);
   float tree=abs(fract(k*(165.+32.*l))-.5);
   float edge=ridges+.022*fb(uv*330.)+.023*(1.-tree*2.)*n(vec2(floor(k*(165.+32.*l)),l))+.02-l*.049;
   c=mix(c,vec3(.021,.026,.041)+(.086-.023*l)*b,1.-S(edge-.003,edge+.003,d.y));
 }
 return c;
}
// Ring of dust and reflected light on the receiving surface.
vec3 ground(vec3 hit,vec3 d,vec3 hue,float flow,float age,float kick){
 vec2 g=hit.xz;
 float r=length(g),rock=fb(g*1.3+fb(g*2.2)*.89),grit=fb(g*9.);
 float v=.47*rock+.53*grit;
 float a=atan(g.y,g.x);
 vec3 c=vec3(.05,.064,.086)*(.46+v)+vec3(.14,.129,.122)*pow(v,2.);
 c*=1.-.53*S(170.,181.,frame);
 float rr=r+(rock-.49)*1.1;
 float edge=1.-S(9.,16.,r);
 float ref=length(cross(normalize(vec3(hit.x-cameraPosition.x+anchor.x,0.,hit.z-cameraPosition.z+anchor.z)),vec3(hit.x,0.,hit.z)));
 float crack=20.;
 for(int i=0;i<9;i++){
   float j=float(i);
   vec2 p=rot(j*2.4+sin(j*43.)*.24)*g;
   float curve=.46*sin(p.x*1.6+j*4.)+.9*sin(j+p.x*.52);
   float fissure=p.y+curve+1.55*(rock-.48)+.44*(grit-.5);
   float fork=abs(fissure-(p.x-2.8)*.49)*1.6+.02;
   crack=min(crack,min(abs(fissure),fork)+max(0.,-p.x)+max(0.,p.x-(6.2+sin(j*97.)*1.37)));
 }
 float heat=S(176.,204.,frame)*(1.-S(645.,824.,frame));
 float light=flow+blast;
 float ring=kick*12.; if(frame>180.&&frame<555.)ring=mod(kick*(frame<294.?10.35:frame<414.?6.49:10.31),7.2);
 float crest=band(rr-ring,.095)*exp(-kick*.68);
 float wet=exp(-ref*(1.65+v*2.))*S(.05,2.,r);
 float k=(1.-S(ring-.3,ring+.04,rr))*S(0.,.04,kick)*(1.-S(6.35,7.2,ring));
 c+=hue*flow*.61*S(1.,4.,rr)*band(ring-rr,.14)*S(0.,.45,ring)*(1.-S(6.,7.2,ring));
 c+=hue*(light*(.53*exp(-r*.38)+.92*wet)+.23*k*light)*pow(v*1.75,2.)*edge;
 c+=hue*heat*(1.18*crest+.33*exp(-abs(rr-2.05)*3.1))*edge;
 c+=heat*fire((1.38*band(crack,.013)+.068*band(crack,.26))*(.46+grit)*S(0.,.33,heat))*(.44+.38*heat);
 c+=S(634.,680.,frame)*(1.-S(695.,830.,frame))*fire(max(0.,1.42*grit+.74*rock-.48)*exp(-.58*abs(rr-1.6)));
 c+=S(634.,675.,frame)*(1.-S(701.,809.,frame))*fire(1.4*band(crack,.026)*(.23+grit)*S(1.,2.,rr));
 c+=heat*fire((.22+1.06*grit)*exp(-abs(rr-1.84)*2.1)+.26*exp(-r*.78));
 c+=hue*light*exp(-r*r*.35)*(.26+grit);
 return c;
}
vec2 sphere(vec3 o,vec3 d,float r){
 float b=dot(o,d),h=b*b-dot(o,o)+r*r;
 return h<0.?vec2(1e3,-1e3):vec2(-b-sqrt(h),-b+sqrt(h));
}
vec3 star(vec3 c,vec3 o,vec3 d,vec3 ctr,float R,float power,bool nova,float groundT){
 vec3 p=o-ctr;
 float z=-dot(p,d);if(z<0.)return c;
 vec3 q=p+z*d;
 float r=length(q)/R;
 if(r>5.)return c;
 power*=1.-S(3.5,5.,r);
 vec3 original=c;
 float fall=exp(-1.29*r)*power;
 vec3 v=q/R;
 float a=gas(v*3.+t*.69);
 float b=gas(v*6.+a*3.-t*.8);
 float fumes=pow(a+.65*b,3.);
 float shine=exp(-abs(r-1.)*4.)*(.45+fumes);
 c+=fall*vec3(1.,.59,.38)*(.69+fumes)*(nova?1.14:1.79);
 c+=shine*vec3(.95,.43,.11)*power*(nova?.74:.81);
 vec2 hole=sphere(p,d,R);
 float ragged=r+(b-.5)*(nova?.54:.22);
 if(ragged<1.53){
   vec3 normal=normalize(v-d*sqrt(max(.0,1.-r*r)));
   normal.yz=rot(t*.49)*normal.yz;
   normal.xy=rot(t*.34)*normal.xy;
   float f=gas(normal*3.6+t*.56);
   float l=gas(normal*9.+vec3(3.,5.,2.)*f-t*.47);
   float fil=gas(normal*26.+l*5.);
   float shell=1.-S(.94,1.05,ragged);
   float streak=abs(sin(normal.x*5.+normal.y*3.+f*6.+t));
   float raw=.35+.83*l+.62*fil+.47*streak-.42*f;
   if(nova)raw=raw*1.3-.76+(.58-f)*1.68;
   vec3 col=fire(raw+.22*band(r-1.,.052));
   c=mix(c,col,C(shell*power));
   c+=power*vec3(1.,.72,.35)*(.2+fumes*.47)*band(ragged-1.,.078);
   c+=vec3(1.,.52,.13)*power*S(1.,1.15,r)*max(0.,fumes-.76)*exp(-abs(r-1.18)*5.);
 }
 return mix(original,c,1.-S(groundT-.2,groundT+1.1,min(hole.x,z-R*.75)));
}
// Integrate along the bounded cylinder, including the conical core, shear filaments and hot skirt.
vec3 plume(vec3 c,vec3 o,vec3 d,float endT,vec3 hue,float flow,float kick,float nova){
 vec3 p=o;
 float aa=dot(d.xz,d.xz),b=dot(p.xz,d.xz),R=3.9*sizeFactor;
 float disc=b*b-aa*(dot(p.xz,p.xz)-R*R);
 if(disc<=0.)return c;
 float nearT=max(.0,(-b-sqrt(disc))/aa),farT=min(endT,(-b+sqrt(disc))/aa);
 if(abs(d.y)>.00001){float top=(10.-p.y)/d.y;if(d.y>0.)farT=min(farT,top);else nearT=max(nearT,top);}
 if(nearT>=farT)return c;
 float count=detail,ds=(farT-nearT)/count;
 vec3 pos=o+d*(nearT+ds*(.38+.24*hash(gl_FragCoord.xy)));
 float width=(frame<294.?1.03:frame<414.?1.57:2.12)*sizeFactor;
 float beamPower=flow;
 float density=0.,core=0.,rim=0.,flames=0.;
 for(int i=0;i<48;i++){
  if(float(i)>=count)break;
  float y=pos.y;
  vec2 q=pos.xz-.05*y*vec2(sin(y*.97+t*5.),cos(y*.78-t*4.3));
  float h=length(q);
  float taper=width*(.72+.084*y+.17*cos(1.34*y-4.4*t));
  vec3 w=vec3(rot(.61*y-3.36*t)*q*1.27,y*.69+t*4.);
  float f=noise3(w);
  float l=noise3(w*2.55+2.22*f-2.9*t);
  float k=noise3(w*6.+l*2.);
  float turbulent=(f-.5)*.91+(l-.5)*.72+(k-.5)*.41;
  float radial=h/taper+turbulent;
  float arc=1.-S(.015,.14,abs(radial-.83));
  float m=1.-S(.12,1.06,radial);
  float thin=length(pos.xz+ .41*(q-pos.xz)+vec2(.086*sin(y*2.+t*12.),.071*cos(t*10.+y)));
  core+=exp(-thin*thin*33.)*ds;
  density+=(arc*.79+m*.48)*ds;
  rim+=ds*arc*max(.0,f+.7*l-.74)*S(.45,1.15,h/taper);
  float fireball=abs(h-1.52-y*.75+turbulent*1.25);
  flames+=ds*(1.-S(.12,.79,fireball))*max(.0,l+.36*f-.41)*exp(-y*1.43);
  pos+=d*ds;
 }
 float v=density*beamPower*.54;
 float white=core*beamPower*2.79;
 float heat=flames*(flow*1.55+nova*1.23);
 vec3 primary=frame<294.?fire(v*1.66+white)*vec3(1.,1.13,.91):hue*(1.-exp(-v*1.48))+vec3(.63,.69,.81)*white+vec3(.78,.34,.68)*pow(v*.62,2.);
 if(frame>=414.){
   primary+=fire(rim*beamPower*9.8)*vec3(1.,1.16,.22);
   primary.g+=v*.14;primary.rb*=vec2(.91,.89);
 }
 else primary+=rim*beamPower*vec3(1.,.87,.68)*1.22;
 c+=primary+fire(heat)*vec3(.94,.63,.72);
 return c;
}
void main(){
 t=frame/60.;
 vec3 d=normalize(ray),o=cameraPosition-anchor;
 float endT=d.y<0.?-o.y/d.y:5000.;
 vec3 hit=o+d*endT;
 float flow=S(170.,182.,frame)*(1.-S(547.,555.,frame))*(1.+.077*sin(21.*t));
 float kick=max(0.,(frame-(frame>=555.?555.:frame>=414.?414.:frame>=294.?294.:172.))/60.);
 vec3 hue=frame<294.?gold:frame<414.?blue:frame<555.?violet:gold;
 vec3 base=sky(d);
 if(endT<98.)base=mix(base,clean>.5?vec3(.1,.11,.14)*(.25+fb(hit.xz)):ground(hit,d,hue,flow,t,kick),1.-S(24.,65.,endT));
 // Distant tree line on a world cylinder. Height profiles and parallax survive an orbit.
 for(int j=0;j<3;j++){
  float l=float(j),rd=36.-l*7.,a=max(.00001,dot(d.xz,d.xz)),b=dot(d.xz,o.xz);
  float det=b*b-a*(dot(o.xz,o.xz)-rd*rd);
  float z=(-b+sqrt(max(.0,det)))/a;
  if(z>0.&&det>0.&&z<endT){
   vec3 tree=o+z*d;
   float s=atan(tree.z,tree.x)*rd;
   float hills=fb(tree.xz*.091+4.*l);
   float ht=1.2+9.*hills-1.25*l;
   float w=2.35+.48*l;
   float crown=(1.-abs(fract(s*w)-.5)*2.)*(.49+1.67*n(vec2(floor(s*w),l)));
   float fringe=n(vec2(s*8.,tree.y*6.))*.44;
   float edge=ht+crown+fringe;
   vec3 bark=vec3(.018,.028,.051)*(.26+1.54*fb(tree.xy*.54+tree.zy))*(1.6-l*.42);
   bark+=vec3(.051,.059,.061)*hills*exp(-abs(tree.y-ht)*.79);
   base=mix(base,bark,1.-S(edge-.035,edge+.035,tree.y));
  }
 }
 float depth=endT;
 if(clean<.5&&disk>.04)depth=min(depth,sphere(o-moon,d,disk).x);
 if(clean<.5&&radius>.04)depth=min(depth,sphere(o-sun,d,radius*.99).x);
 if(clean<.5&&blast>.15)depth=min(depth,sphere(o-vec3(0.,1.29*blast,0.),d,blast*2.78*sizeFactor).x);
 float eyeZ=max(.025,depth*dot(d,-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z)));
 gl_FragDepth=clamp(260./259.975*(1.-.025/eyeZ),0.,1.);
 vec3 c=base;
 if(clean<.5){
  if(frame<180.){
   if(radius>.01)c=star(c,o,d,sun,radius,1.-S(132.,164.,frame),false,endT);
   vec3 p=o-sun;float z=-dot(p,d);
   vec3 v=p+d*z;
   float r=length(v);
   if(frame>114.&&z>0.){
    float amp=S(114.,141.,frame)*(1.-S(154.,174.,frame));
    vec3 q=v;q.xy=rot(r*.71-4.*t)*q.xy;
    float vortex=.5+.5*sin(5.*atan(q.y,q.x)+gas(q*1.7+t)*4.);
    c+=amp*exp(-r*.52)*vec3(1.,.69,.35)*(1.3*vortex+.8)*(.4+1.32*gas(q*4.));
   }
   if(disk>.01){
    vec3 q=o-moon;
    float l=length(q-d*dot(q,d))-disk;
    if(dot(q,d)<0.&&sphere(q,d,disk).x<sphere(p,d,radius).x+.1){
     c=mix(vec3(.035,.022,.049)+vec3(.061,.029,.025)*S(18.,88.,frame),c,S(-.022,.015,l));
     c+=vec3(1.,.78,.39)*band(l,.036)*1.4*S(34.,61.,frame);
    }
   }
   if(z>0.)c+=vec3(1.,.66,.39)*S(107.,132.,frame)*(.22/(r+.04)+1.5*exp(-r*r*16.));
  }
  if(frame>=166.&&frame<180.){
    float z=-dot(o.xz,d.xz)/max(.00001,dot(d.xz,d.xz));
    vec3 q=o+z*d;float r=length(q.xz);
    c+=gold*S(166.,171.,frame)*band(r,.032)*S(10.-10.*S(166.,172.,frame),10.1-10.*S(166.,172.,frame),q.y)*step(q.y,10.)*3.;
  }
  if(frame>=172.&&frame<555.)c=plume(c,o,d,endT,hue,flow,kick,0.);
  if(frame>636.)c=plume(c,o,d,endT,hue,0.,kick,1.13*S(636.,673.,frame)*(1.-S(678.,810.,frame)));
  if(blast>0.)c=star(c,o,d,vec3(0.,1.29*blast,0.),max(.01,blast*2.84)*sizeFactor,1.-S(618.,668.,frame),true,endT);
  if(frame>=172.){
   float z=-dot(o.xz,d.xz)/max(.00001,dot(d.xz,d.xz));
   vec3 q=o+d*min(endT,z);float r=length(q.xz);
   float k=flow+blast;
   if(z>0.){
    c+=hue*k*.42*exp(-r*.74)+vec3(1.,.46,.22)*k*.34*exp(-abs(q.y)*1.19-r*.26);
    float glow=exp(-.27*length(q*vec3(1.,1.85,1.)));
    c+=flow*glow*(.39+.82*gas(q*1.19-t*.43))*(frame<294.?vec3(.84,.46,.22):hue*.45);
   }
   if(kick<.87&&d.y<-.011&&frame>176.){
    float loft=.18+.58*kick;
    vec3 fogPos=o+d*((loft-o.y)/d.y);
    float q=gas(1.34*fogPos-vec3(0,t*1.86,0));
    float dustRing=length(fogPos.xz)-kick*11.+(q-.5)*3.;
    float a=exp(-abs(dustRing)*.98)*S(.18,.75,q)*(1.-S(.28,.87,kick));
    c+=vec3(.75,.52,.37)*a;
   }
   if(endT<80.){
    float dust=fb(hit.xz*1.25+t*.75);
    float rad=length(hit.xz);
    float smoke=exp(-abs(rad-kick*12.+dust*1.8)*1.36)*pow(dust,2.)*exp(-kick*1.44);
    float rr=mod(kick*(frame<294.?10.35:frame<414.?6.49:10.31),7.2);
    float annulus=rr-rad+.67*(dust-.5);
    if(frame<555.) c+=flow*hue*(.17+dust*.24)*S(-.08,.15,annulus)*exp(-abs(annulus)*.62)*(1.-S(6.6,7.2,rr));
    if(frame<555.) c+=hue*.5*band(rad-rr+.52*(dust-.5), .085)*S(.2,1.1,rr)*(1.-S(5.,7.2,rr));
    float depthFog=S(6.,19.,rad);
    c+=depthFog*vec3(.017,.019,.029)*dust;
    c+=vec3(.86,.54,.36)*smoke*3.44;
   }
  }
 }
 float f=frame;
 bool invert=(f>=172.&&f<180.)||(f>=294.&&f<300.)||(f>=414.&&f<420.)||(f>=555.&&f<563.);
 if(invert&&flashMode>.5&&clean<.5){
   bool light=(f>=176.&&f<180.)||(f>=297.&&f<300.)||(f>=417.&&f<420.)||f>=559.;
   vec3 floorRay=normalize(-o);
   vec2 v=vec2(dot(d,normalize(cross(floorRay,vec3(0,1,0)))),d.y-floorRay.y);
   float r=length(v),ang=atan(v.x,v.y);
   float lines=pow(n(vec2(ang*238.,floor(f*.42))),13.)*S(.08,.49,r)*1.27;
   float comb=gas(d*36.+f*.31);
   float beamMask=1.-S(.004,.08+.13*max(v.y,0.),abs(v.x));
   float brush=beamMask*S(-.035,.03,v.y)*step(f,181.)*(.7+comb);
   float ink=S(.52,.94,max(c.r,max(c.g,c.b))*.72+brush+lines*2.44+.77*(comb-.5)+.72*(n(gl_FragCoord.xy)-.5));
   c=mix(vec3(.029),vec3(1.36,1.29,1.19),light?1.-ink:ink);
 }
 // Smooth HDR shoulder preserves the hot core without hard clipping the colored shell.
 vec3 excess=max(c-.72,vec3(0.));
 c=min(c,vec3(.72))+.28*(1.-exp(-excess*3.57));
 gl_FragColor=vec4(mix(vec3(dot(c,vec3(.21,.72,.07))),c,saturation)*strength,1.);
}
