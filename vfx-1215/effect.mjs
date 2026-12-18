// Shared with Xiao's combat materials. No preview camera, renderer or media dependency.
export const celestialGLSL = `#define S smoothstep
#define TAU 6.2831853
const vec3 ice=vec3(.14,.91,1.35), blue=vec3(.08,.32,1.), lilac=vec3(.65,.54,1.);
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float cloud(vec2 p){
  float n=0.,w=.55;
  for(int i=0;i<5;i++){n+=w*noise(p);w*=.53;p=rot(.82)*p*2.13+7.;}
  return n;
}
float line(float d,float w){return w/(w+abs(d));}
float flare(vec2 p){
  float r=length(p);
  return .032/(r+.003)+(.65*line(p.y,.002)+.45*line(p.x,.002))*exp(-r*4.);
}
float dust(vec2 p,float t){
  p.y-=t*.07;
  vec2 id=floor(p*13.),q=fract(p*13.)-.5;
  float h=hash(id);
  q+=vec2(h-.5,hash(id+13.)-.5)*.75;
  q.y*=.65;
  return step(.69,h)*(.55+.45*sin(h*300.+t*6.))*pow(.021/(.021+length(q)),2.)*7.;
}
float glyph(vec2 p,float t){
  vec2 q=rot(t)*p;
  float d=abs(max(abs(q.x),abs(q.y))-.23);
  q=rot(.33)*q;
  d=min(d,abs(max(abs(q.x),abs(q.y))-.205));
  return line(d,.00095)+.45*line(length(p)-.31,.0009);
}
`

export const convergenceGLSL = celestialGLSL + `// Stroke coordinates use a 208 x 117 design grid, origin at the upper left.
float stroke(vec2 p,vec2 a,vec2 b,float w0,float w1,float bend){
  vec2 d=b-a;
  float u=dot(p-a,d)/dot(d,d);
  float x=dot(p-a,normalize(vec2(-d.y,d.x)))-bend*u*(1.-u)*4.;
  return (1.-S(-.16,.32,abs(x)-mix(w0,w1,u)))*step(0.,u)*step(u,1.);
}
float slash(vec2 p,vec2 a,vec2 b,float w){
  return stroke(p,a,b,.04,w,0.);
}
vec3 ink(vec2 uv,float f){
  vec2 p=vec2(uv.x,1.-uv.y)*vec2(208.,117.);
  float x=p.x,y=p.y;
  float j=floor((f-450.)*.5);
  vec2 q=p-vec2(108.,88.);
  float a=atan(q.y,q.x),r=length(q);
  float ray=noise(vec2(a*4.,j))+.19*noise(vec2(a*48.,j));
  float k=0.;
  if(j==1.){
    vec2 h=p-vec2(102,46);
    float slope=h.y+.69*h.x;
    float stripe=abs(slope)-.16*length(h);
    float hole=1.-S(-4.,19.,stripe+.072*length(h)*ray);
    float spike=1.-S(0.,6.,abs(h.x-.33*h.y)-max(0.,-h.y)*.14);
    return vec3(1.-.94*max(hole*(1.-S(0.,77.,h.x)),spike*.69*step(h.y,0.)));
  }
  if(j==0.)return mix(vec3(.04,.07,.23),vec3(1.),S(.05,1.14,1.3-r*.0069+.42*(ray-.54)+.15*sin(a*5.)));
  if(j<5.){
    float b=5.-j;
    float white=1.-S(-b,b,max(x-103.-.11*y, y-32.-.49*x-3.*b));
    float diag=abs(q.y+.7*q.x);
    float blur=.04*r*b;
    k=max(white,1.-S(1.,2.+blur,diag));
    k=max(k,slash(p,vec2(95,54),vec2(124,125),2.));
    k+=.32*pow(ray,3.)*exp(-r*.016)+.23*pow(r/135.,3.)*b;

    if(j==2.)k=max(k,1.-S(-5.,5.,y+.58*x-110.));
    if(j>=3.)k+=.21*exp(-abs(q.y+q.x*.68)/15.);
    return vec3(k);
  }
  if(j<12.){
    float s=j-5.;
    vec2 tip=vec2(108.+.63*s,88.+1.55*s);
    vec2 h=tip-p;
    float rag=noise(vec2(x*.14,y*.27))*3.+noise(vec2(x*.05,y*.09))*9.;
    float cut=abs(h.x-.65*h.y)+.48*rag;
    float edge=h.y*max(.05,.78-.109*s);
    float fan=1.-S(-.4,.4,cut-edge+rag*.36);
    float wing=step(0.,h.x)*(1.-S(-.45,.45,abs(h.y-h.x*.65)-h.x*(.37-.032*s)+rag*.78));
    k=max(fan,wing)*step(0.,h.y);
    k=max(k,stroke(p,tip,vec2(99.-5.*s,-1.),.05,3.,-3.));
    k=max(k,stroke(p,tip,vec2(-5.,9.+s*3.),.05,3.,4.));
    for(int i=0;i<7;i++){
      float z=float(i);
      k*=1.-(.32+.67*S(5.,8.,j))*slash(p,tip-vec2(2.,4.),vec2(12.+14.*z,-2.),.08+1.04*hash(vec2(z,j)));
    }
    if(j<=7.){
      k=max(k,stroke(p,vec2(43,128),vec2(222,-20),1.4,1.6,9.));
      k=max(k,stroke(p,vec2(-5,113),vec2(98,92),1.,.2,5.));
      k=max(k,slash(p,vec2(118,79),vec2(178,-5),1.));
      k=max(k,S(206.+y*.02,211.+y*.02,x+.86*y-82.-s*10.+rag));
    }
    vec2 z=rot(.46)*(p-tip-vec2(6,10));
    k=max(k,step(abs(z.x+sin(z.y)*.6),1.+abs(z.y)*.12)*step(abs(z.y),8.));
    k=max(k,slash(z,vec2(0),vec2(-9,7),.55));
    k=max(k,slash(z,vec2(0),vec2(6,9),1.));
    k=max(k,slash(z,vec2(0),vec2(-4,11),.87));
    return vec3(k);
  }
  if(j<=17.){
    float s=j-12.;
    vec2 b=vec2(112.-s,105.+s*4.);
    float chip=noise(vec2(x*.26,y*.11))*7.+noise(p*.04)*6.;
    k=stroke(p,vec2(51.-s*11.,-3),b,5.-s*.93,.5,-6.+s);
    k=max(k,stroke(p,vec2(-8,21.+s*5.),b,3.6,.12,5.));
    k=max(k,slash(p,vec2(71.+s,-3.),b+vec2(4,4),.8+s*.64));
    k=max(k,slash(p,vec2(57,0),vec2(26.-s*4.,120),.8-.14*s));
    k=max(k,slash(p,vec2(70,0),vec2(175.+s*12.,95.-s*7.),.18));
    k=max(k,step(y+chip,31.-s*5.-.3*x)*step(x,72.-s*12.));
    if(j>=13.){
      vec2 h=p-vec2(0,51.-s*1.2);
      float arc=h.y-.00186*h.x*h.x-.087*h.x;
      float w=(.03*x+.4)*s;
      k=max(k,(1.-S(.3,.8,abs(arc)-1.35-x*.006))*step(x,118.+chip));
      k+=.58*exp(-abs(arc)/(w+.1))*(1.-S(100.,136.+s*8.,x));
      k=max(k,step(abs(arc-7.),w*.41)*step(100.+chip,x)*step(x,125.+s*8.+chip));
    }
    return vec3(k);
  }
  if(j<=26.){
    float s=j-18.;
    float top=79.+s*5.;
    float bot=106.-s*2.-max(0.,s-5.)*16.;
    float w=4.8+max(0.,s-4.)*3.4;
    k=stroke(p,vec2(top,2.),vec2(bot,120.),0.,w,0.);
    k*=S(.05,.85,y/117.+.43-.27*noise(vec2(x*.12,y*.09)));
    if(j<21.)k=max(k,slash(p,vec2(82,5),vec2(65.-s*24.,120),.98));
    if(j==18.){
      k=max(k,step(.83,fract((x+.65*y)*.23))*S(100.,115.,y)*step(x,50.));
      k*=step(.41,fract((x+.65*y)*.23));
    }
    for(int i=0;i<9;i++){
      float z=float(i);
      k=max(k,slash(p,vec2(top,2),vec2(240.-z*37.,50.+z*5.),.07)*.43);
    }
    if(j>=24.)k*=S(7.,10.,abs(y+.0019*(x-95.)*(x-95.)-119.+(s-5.)*19.));
    return vec3(k);
  }
  float brush=noise(vec2((y+.55*x)*2.,x*.04));
  if(j==27.)return vec3(S(.51,.96,brush)*S(65.,135.,200.-y));
  float edge=45.-(f-506.)*14.+.003*(x-103.)*(x-103.)-brush*46.;
  return vec3(S(-1.,1.,y-edge));
}
// Tapered, curved blades in the launch plane. Separate sharp core and torn fringe.
vec3 blade(vec2 p,float angle,float spread,float bend,float phase,vec3 hue){
  vec2 h=rot(-angle)*p;
  float x=h.x;
  float w=.002+max(0.,x)*spread;
  float d=(h.y-bend*x*x)/w;
  float streak=noise(vec2(10.*d,7.*x-phase));
  float mask=1.-S(.67,1.05,abs(d)+.28*streak);
  vec3 body=hue*(mask*(.48+.52*streak)+line(abs(d)-.8,.041)*.9);
  return (body+hue*exp(-abs(d)*.63)*.26)*S(.0,.045,x);
}
vec3 launch(vec2 p,float f,float n){
  float s=S(388.,403.,f);
  vec2 q=p-vec2(mix(-.024,.025,s),mix(-.12,-.185,s));
  float r=length(q),a=atan(q.y,q.x);
  float phase=f*.16;
  float radial=noise(vec2(8.*a,r*2.-phase));
  vec3 deep=vec3(.024,.032,.088)+vec3(.11,.19,.52)*radial*exp(-2.*r);
  if(f<388.)return deep;
  if(f>=394.&&f<396.){
    // Two-frame negative: separate chisel strokes, narrow gaps, off-centre bloom.
    vec2 u=rot(-.59)*(q-vec2(-.055,.07));
    float core=length(u*vec2(.67,1.49));
    float flash=1.-S(.15,.33,core+.08*radial-.08*n);
    float angle=atan(p.y+.13,p.x+.014);
    float rays=0.;
    for(int i=0;i<6;i++){
      float z=float(i);
      float theta=angle+z*.11;
      float freq=6.+2.*z;
      float d=abs(fract(theta*freq/TAU+.21*z)-.5);
      float width=.012+.086*hash(vec2(floor(theta*freq/TAU+.21*z),z));
      rays=max(rays,1.-S(width*.67,width,d));
    }
    return vec3(max(flash,rays*S(.18,.48,r))+.22*radial*exp(-3.*r));
  }
  if(f>=446.){
    vec3 c=vec3(.012,.023,.125)+vec3(.12,.14,.3)*pow(radial,3.);
    return c+vec3(1.2)*exp(-8.*r)+blade(q,2.1,.29,.25,phase,vec3(2.))*(1.-S(.075,.19,r))
      +blade(q,4.12,.48,-.52,phase,vec3(.88));
  }
  float k=S(395.,406.,f)*(1.-S(433.,438.,f));
  float m=cloud(rot(r*1.7)*q*5.+vec2(phase*.11,1.));
  vec3 c=deep+vec3(.17,.29,.68)*pow(m,2.)*k*1.32;
  vec2 v=rot(-.65)*(q-vec2(-.17,.25));
  float tail=1.-S(406.,418.,f);
  float ring=length(v*vec2(.73,1.62));
  float dist=abs(ring-.57*S(394.,411.,f));
  c+=k*(blue*exp(-dist*11.)*.47+ice*line(dist,.005)*(.24+m)*(.48+tail));
  c+=k*vec3(.35,.63,1.)*pow(m,4.)*.75;
  float red=S(409.,410.,f)*(1.-S(435.,438.,f));

  c+=blade(q,3.56-.34*s,.12,-.34,phase,vec3(.81,1.,1.1))*tail;
  c+=blade(q,.54,.087,.54,phase,vec3(.58,.86,1.))*tail;
  c+=blade(q,1.82,.107,-.25,phase,blue)*.53;
  c+=blade(q,3.29,.017,-.29,phase,ice)*.6;
  if(red>0.){
    vec2 h=rot(-2.16+.045*sin(phase))*q;
    float d=abs(h.y)/(.002+.134*abs(h.x));
    float rim=S(416.,430.,f);
    vec3 ruby=vec3(.22,.036,.28)+vec3(1.1,.014,.065)*exp(-d*1.45);
    ruby+=lilac*rim*(line(d,.08)*2.+line(d-.87,.025));
    c=mix(c,ruby,red*S(0.,.16,h.x)*(1.-S(1.,1.8,d)));
    c+=blade(q,2.16,.13,.0,phase,lilac)*rim*.43;
    c+=blade(q,2.06,.008,.04,phase,vec3(1.,.52,.53))*S(413.,418.,f);
    c+=blade(q,2.28,.014,-.06,phase,vec3(1.,.12,.32))*.45;
    c+=blade(q,1.53,.017,-.13,phase,lilac)*.64;
    c+=vec3(.32,.44,.73)*exp(-abs(q.y-.3*q.x)*6.)*S(.0,.22,r);
    c*=1.-.72*red*S(.02,.3,r)*max(1.-S(.06,.22,abs(a-1.66)),1.-S(.05,.25,abs(a-2.73)));
  }else{
    c+=blade(q,2.19,.11,.01,phase,vec3(1.44,1.39,1.63))*(f<396.?.13:1.);
  }
  c+=vec3(1.,.94,1.)*(flare(q)*(.31+.52*tail)+line(q.y,.001)*.44);
  c+=ice*exp(-r*5.)*1.4*S(391.,398.,f)*(1.-S(399.,405.,f));
  float front=S(422.,432.,f)*S(.36,.54,p.x-p.y*.83+(f-430.)*.027);
  c=mix(c,blue*(.39+n)+ice*pow(n,3.)*3.,front*(1.-S(434.,435.,f)));
  if(f>=435.&&f<438.)c=vec3(.026,.13,.54)+blue*n*.54+ice*pow(n,4.)*1.4;
  if(f>=438.){
    c+=tail*deep+vec3(.28,.48,.8)*exp(-r*3.5);
    c+=blade(q,3.35,.13,-.27,phase,vec3(.75,.88,1.))*S(438.,440.,f);
    c+=blade(q,.83,.056,.49,phase,ice)*.66;
    c*=1.-S(440.,446.,f)*.52;
  }
  if(f<396.)c*=.78;
  if(f>=396.&&f<410.)c=max(vec3(0.),c-.13);
  if(f>=410.&&f<438.)c*=.88;
  return c;
}
`

// Display-space cinematic pass. All phase offsets are evaluated from source frame.
export function create(T,{base=null}={}){
  const uniforms={base:{value:base},uProgress:{value:0},mode:{value:0}}
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
varying vec2 v;
uniform sampler2D base;
uniform float uProgress,mode;
${convergenceGLSL}void main(){
  float f=floor(uProgress*659.+.5),t=f/60.;
  vec2 p=(v-.5)*vec2(1.777778,1.);
  float r=length(p);
  vec3 bg=pow(texture2D(base,v).rgb,vec3(.45455));
  vec3 c=bg;
  if(mode>=2.){gl_FragColor=vec4(bg,1.);return;}
  if(f<163. || (f>=299. && f<450.)){
    float n=cloud(p*4.+vec2(t*.4,-t*.23));
    c=vec3(.018,.023,.084)+vec3(.09,.26,.65)*pow(n,3.)+bg*.17;
    c+=lilac*dust(p,t)*.45;
    if(f<27. || (f>=370.&&f<387.)){
      c+=bg*.28+blue*.13*exp(-r*5.)+lilac*flare(p+vec2(0,.17))*.18;
    }else if(f<163.){
      float k=S(26.,48.,f)*(1.-S(99.,136.,f));
      vec2 q=p-vec2(.02*sin(t*4.),.036);
      float d=abs(q.x+.09*q.y);
      float body=exp(-d*18.)*S(-.14,.09,q.y);
      float halo=exp(-d*4.)*S(-.47,.33,q.y);
      c+=k*(body*vec3(1.55,1.32,1.07)+halo*(ice*.73+vec3(.43,.44,.72)*n)+blue*n*n*.52);
      c+=vec3(.89,.94,1.)*flare(q)*(.87+exp(-abs(f-27.)*.17))*(1.-S(90.,141.,f));
      c+=line(length(q)-.29,.002)*ice*S(34.,44.,f)*(1.-S(44.,59.,f));
      c+=vec3(.1,.21,.6)*exp(-r*1.7)*(.49+1.-S(32.,53.,f));
      float zoom=exp(-abs(f-39.)*.2);
      c+=zoom*(vec3(.77,.9,1.)*exp(-r*3.)+ice*line(q.x,.018));
      c+=blade(q,1.55,.04,0.,t,ice)*(1.-S(31.,42.,f));
      float wave=S(94.,104.,f)*(1.-S(108.,125.,f));
      c=mix(c,c*.34+blade(q+vec2(-.07,.06),2.88,.31,-.47,t,ice)*.54+
        (ice+vec3(.78))*pow(n+.54,2.)*exp(-length((q-vec2(.015,.088))*vec2(1.4,.79))*3.9),wave);
      c+=bg*S(113.,143.,f)*.39;
      c=max(vec3(.012,.025,.08),c-vec3(.09,.11,.082)*S(33.,51.,f)*(1.-S(110.,125.,f)));
      c+=vec3(.65,.74,.94)*line(q.x,.007)*S(88.,98.,f)*(1.-S(100.,105.,f));
    }else if(f<386.){
      vec2 q=p-vec2(.07,.32);
      float k=S(299.,338.,f)*(1.-S(345.,373.,f));
      c+=lilac*glyph(q,t)*.75+ice*flare(q)*k*2.;
      c+=k*(blue*n+ice*pow(n,4.)*6.)*S(-.24,.39,p.y);
      float edge=p.y-.42*p.x*p.x-.44+(f-327.)*.016;
      c+=ice*line(edge,.008)*k*1.7+vec3(.08,.23,.39)*n;
      c+=blade(p-vec2(.46,.16),-.78,.023,0.,t,ice);
      c+=vec3(.24,.32,.39)*pow(n,2.)*k;
      c*=1.-.21*S(308.,330.,f);
    }else{
      c=launch(p,f,n);
    }
  }else if(f<299.){
    float u=(f-163.)/50.;
    vec2 q=p+vec2(0,.14);
    float ring=length(q*vec2(1.,2.7));
    c+=ice*(line(ring-u*1.5,.018)*1.4+flare(q)+line(q.x,.04)*3.)*exp(-u*4.);
    c+=blue*dust(q,t)*max(0.,1.-u);
    c+=vec3(.22,.23,.24)*(1.-S(-.05,.28,p.y))*(1.-S(277.,279.,f));
    c*=.66+.34*S(163.,177.,f);
  }else if(f<510.){
    c=ink(v,f);
  }else if(f<554.){
    float g=dot(bg,vec3(.21,.72,.07));
    float floorMask=1.-S(.035,.115,p.y);
    float mono=.41+.48*floorMask+.22*(g-.53)+.076*noise(p*120.);
    mono+=.14*line(p.y-.42*p.x+.05,.004)+.17*line(p.y+.38*p.x+.08,.003);
    mono+=.25*line(p.x-.22,.002);
    c=vec3(mix(f==510.?.94:.68+(g-.5)*.69,mono,S(511.,515.,f)));
    if(f>=547.){
      vec2 h=p-vec2(.03,-.1);
      float rays=noise(vec2(atan(h.y,h.x)*18.,length(h)*4.));
      float z=p.y+.095+.18*noise(p*7.)+.33*rays-.23;
      float m=S(-.065,.04,z);
      if(f>=551.)m=(1.-m)*S(-.48,-.08,p.x);
      float cut=abs(h.y-.76*h.x);
      float flarePath=exp(-cut*17.)*exp(-length(h)*1.9);
      c=vec3(.028+.93*m+.37*line(h.x+h.y*.34,.011)+flarePath*(.42+rays));
      c+=vec3(.45)*line(length(h*vec2(.44,1.))-.22,.002);
      c-=vec3(.35)*m*line(fract((p.x+p.y)*4.)-.5,.011);
    }
  }else{
    float u=(f-554.)/74.;
    vec2 q=p-vec2(.13-.11*u,.035);
    float l=length(q);
    float n=cloud(rot(l*3.-u*2.)*q*6.+vec2(u,0.));
    float k=1.-S(.61,1.04,u);
    c=bg*(1.-.79*k)+k*blue*n*n*.36;
    c+=k*(ice*flare(q)*(3.-2.*u)+vec3(.72,.9,1.)*glyph(q*(.88+u*u),2.3+u)*1.4);
    c+=k*(ice*pow(n,4.)*4.+blue*n)*exp(-l*2.9);
    // Broken glass and filaments expanding around the target.
    vec2 cell=rot(u*.7)*q*(11.-u*4.);
    vec2 shard=rot(6.*hash(floor(cell)))*(fract(cell)-.5);
    float edge=abs(shard.x)+.21*abs(shard.y);
    float fragments=(1.-S(.042,.058,edge))*step(.65,hash(floor(cell)+4.));
    float crack=abs(fract(n*4.+l*2.-u)-.5);
    c+=k*(ice*fragments+blue*line(crack,.017)*1.5)*S(.17,.45,n);
    c+=k*(lilac*dust(q*1.45,t)*2.+ice*line(q.x,.003)*1.5);
    vec2 h=rot(-.83)*q;
    c+=k*(ice*line(h.y,.011)+blue*exp(-abs(h.y)*8.))*.78;
    c+=k*vec3(1.)*line(h.y-.27,.001)*S(-.37,.05,h.x);
    c+=k*ice*line(h.y+.27,.001)*S(-.37,.05,h.x);
    c+=k*vec3(.82,.84,1.)*pow(n,3.)*exp(-l*2.)*.93;
    c+=k*vec3(.92,.94,1.)*glyph(q-vec2(-.13,.14),.75)*.86;
    c+=k*vec3(1.,.78,.94)*flare(q-vec2(.04,.29))*.62;
    c=max(vec3(.035,.06,.15),c-vec3(.13,.14,.11)*k);
    c+=vec3(1.)*(.35*exp(-u*14.)+.31*S(.89,1.02,u));
    c=mix(c,bg*1.74-.27,S(.96,1.05,u));
  }
  if(f<450.||f>=554.)c*=1.-.24*r*r;
  if(mode==1.)c=mix(bg*.5,min(c,vec3(.82)),.7);
  gl_FragColor=vec4(c,1.);
}`
  })
  const root=new T.Mesh(new T.PlaneGeometry(2,2),material)
  root.frustumCulled=false
  return {root,frames:660,fps:60,markers:[27,163,299,388,394,410,435,446,450,506,547,551,554,630].map(frame=>({frame})),
    seek(frame,{mode=0}={}){
      uniforms.uProgress.value=Math.min(1,Math.max(0,frame/659))
      uniforms.mode.value=mode
    },
    dispose(){root.removeFromParent();root.geometry.dispose();material.dispose()}
  }
}
