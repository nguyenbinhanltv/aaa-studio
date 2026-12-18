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
#define S smoothstep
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
vec3 arc(vec2 p,float a,float width,float time){
  vec2 q=rot(a)*p;
  float x=q.x;
  float w=.002+width*max(0.,x);
  float d=(q.y-.49*x*x+.08*x*sin(7.*x+time))/w;
  float fil=noise(vec2(x*5.-time,d*13.));
  return (ice*line(d-.85,.06)*2.+blue*(.15+fil)*exp(-abs(d))+
    vec3(.92,.98,1.)*pow(max(0.,1.-abs(d)),4.))*S(-.01,.025,x)*(1.-S(.53,1.,x));
}
float glyph(vec2 p,float t){
  vec2 q=rot(t)*p;
  float d=abs(max(abs(q.x),abs(q.y))-.23);
  q=rot(.33)*q;
  d=min(d,abs(max(abs(q.x),abs(q.y))-.205));
  return line(d,.00095)+.45*line(length(p)-.31,.0009);
}
vec3 ink(vec2 p,float f){
  float t=(f-450.)/56.;
  float r=length(p),a=atan(p.y,p.x);
  float rays=noise(vec2(a*19.,t*3.))+.35*noise(vec2(a*100.,r*3.));
  if(f<452.)return vec3(.4,.44,.56)+(.22+rays)*.3/(r+.05);
  vec2 q=rot(-.73)*p;
  float g=q.y-.09*q.x*q.x+.003*rays;
  float stroke=1.-S(.001,.004,abs(g)-(.003+.014*r)*(rays+.1));
  float wedge=S(.65,1.1,cos(3.*a+2.3+t*1.3)+.29*rays-t*1.25);
  float fan=1.-S(.03,.055,abs(p.x+.82*p.y)-max(p.y,0.)*(.41+rays*.6-t*1.5));
  float k=max(wedge,max(fan*step(-.03,p.y),stroke))*(1.-S(.48,.77,t));
  k=max(k, S(.54,.8,t)*(1.-S(.001,.004,abs(p.x+.056*p.y)-.011+.021*p.y)));
  return vec3(max(k,1.-S(.035,.15,t))+.013*pow(rays,4.));
}
void main(){
  float f=floor(uProgress*659.+.5),t=f/60.;
  vec2 p=(v-.5)*vec2(1.777778,1.);
  float r=length(p);
  vec3 bg=pow(texture2D(base,v).rgb,vec3(.45455));
  vec3 c=bg;
  if(mode>=2.){gl_FragColor=vec4(bg,1.);return;}
  if(f<163. || (f>=299. && f<450.)){
    float n=cloud(p*4.+vec2(t*.4,-t*.23));
    c=vec3(.018,.023,.084)+vec3(.09,.26,.65)*pow(n,3.)+bg*.17;
    c+=lilac*dust(p,t);
    if(f<27. || (f>=370.&&f<387.)){
      c+=bg*.38+blue*.13*exp(-r*5.)+lilac*flare(p+vec2(0,.17))*.18;
    }else if(f<163.){
      float k=S(26.,48.,f)*(1.-S(99.,136.,f));
      vec2 q=p-vec2(.05*sin(t*4.),.03);
      float d=abs(q.x+.09*q.y);
      float body=line(d,.035+.18*max(q.y,0.))*S(-.24,.12,q.y);
      c+=k*(body*(ice+vec3(n*n*2.))+blue*n*n*1.3+glyph(q,t)*ice*.4);
      c+=flare(q)*(1.+4.*exp(-abs(f-27.)*.2))*ice*(1.-S(90.,141.,f));
      for(int i=0;i<3;i++){
        float j=float(i);
        vec2 u=rot(t*3.+j*2.094)*q;
        u.y*=2.8;
        c+=k*arc(u,.1,.39,t*3.)*.65;
      }
      c+=ice*exp(-abs(f-105.)*.19)*n*2.+bg*S(113.,143.,f)*.55;
    }else if(f<387.){
      vec2 q=p-vec2(.07,.32);
      float k=S(299.,338.,f)*(1.-S(345.,373.,f));
      c+=lilac*glyph(q,t)*.75+ice*flare(q)*k*2.;
      c+=k*(blue*n+ice*pow(n,4.)*6.)*S(-.24,.39,p.y);
      for(int i=0;i<5;i++)c+=arc(q,float(i)*1.256+t,.083,t)*k;
    }else{
      vec2 q=p+vec2(-.035,.13);
      float k=S(387.,412.,f);
      float l=length(q);
      float m=cloud(rot(l*2.)*q*6.+vec2(t,0.));
      c+=blue*m*m*k*.66+.26*lilac*glyph(q*vec2(.55,1.),t)*k;
      for(int i=0;i<5;i++)c+=arc(q,float(i)*1.257-.25*t+.32*sin(float(i)*42.+t),.14+.09*cos(float(i)*3.),t*2.)*(.55+.42*k);
      vec2 h=rot(-2.17)*q;
      float d=abs(h.y)/(.008+.28*abs(h.x));
      c=mix(c,vec3(.13,.02,.19)+vec3(1.,.045,.13)*exp(-3.*d)+lilac*line(d,.025),
        S(407.,421.,f)*S(0.,.17,h.x)*(1.-S(.73,1.,d)));
      c+=ice*flare(q)*(.6+2.*(1.-k));
      c=mix(c,blue*(.44+n)+ice*pow(n,5.)*3.,S(426.,437.,f)*(1.-S(437.,447.,f)));
    }
  }else if(f<299.){
    float u=(f-163.)/50.;
    vec2 q=p+vec2(0,.14);
    float ring=length(q*vec2(1.,2.7));
    c+=ice*(line(ring-u*1.5,.018)*1.4+flare(q)+line(q.x,.04)*3.)*exp(-u*4.);
    c+=blue*dust(q,t)*max(0.,1.-u);
  }else if(f<506.){
    c=ink(p+vec2(-.035,.13*(1.-S(470.,495.,f))),f);
  }else if(f<554.){
    float y=p.y+.36*abs(p.x)+.06*noise(vec2((p.x+p.y)*180.,t));
    float g=dot(bg,vec3(.21,.72,.07));
    c=vec3(g*1.26+.04+exp(-(f-506.)*.21)*.69);
    c*=1.-S(.55,.56,y-(f-506.)*.067);
    c*=1.-.57*S(542.,553.,f);
  }else{
    float u=(f-554.)/74.;
    vec2 q=p-vec2(.13-.11*u,.035);
    float l=length(q);
    float n=cloud(rot(l*3.-u*2.)*q*6.+vec2(u,0.));
    float k=1.-S(.61,1.04,u);
    c=bg*(1.-.79*k)+k*blue*n*n*.67;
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
    for(int i=0;i<4;i++)c+=k*arc(q,float(i)*1.57+u,.16,t)*.52;
    c+=vec3(1.)*(.46*exp(-u*10.)+.39*S(.9,1.1,u)*exp(-max(0.,u-1.1)*3.));
  }
  c*=1.-.32*r*r;
  if(mode==1.)c=mix(bg*.5,min(c,vec3(.82)),.7);
  gl_FragColor=vec4(c,1.);
}`
  })
  const root=new T.Mesh(new T.PlaneGeometry(2,2),material)
  root.frustumCulled=false
  return {root,frames:660,fps:60,markers:[27,163,299,390,450,506,554,630].map(frame=>({frame})),
    seek(frame,{mode=0}={}){
      uniforms.uProgress.value=Math.min(1,Math.max(0,frame/659))
      uniforms.mode.value=mode
    },
    dispose(){root.removeFromParent();root.geometry.dispose();material.dispose()}
  }
}
