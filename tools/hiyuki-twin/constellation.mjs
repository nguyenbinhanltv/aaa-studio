import {T,V,pi,tau,paint,ramp} from './brush.mjs'
export function create(trace){
 const gold=V(1,.43,.064),cyan=V(.015,.57,1),pearl=V(1,.84,.53),foam=V(.16,1,.88),red=V(1,.05,.007),ice=V(.53,.88,1)
 const fx=paint(trace,gold),{mesh,schedule,burst,guide,sheet,scatter,updates,rand,curve,root,cut,ripple}=fx
 const A=V(1.98,1.2,-2.24),B=V(3.57,1.15,-.54),C=V(-1.19,1.05,-.74),P=V(-2.34,.83,2.21)
 ;[A,B,C].forEach((p,i)=>{
  const ball=fx.orb(p,.264)
  ball.material.color.set(0x5395ad)
  const on=[36,73,84][i]
  updates.push(f=>{
    const energy=Math.max(...[on,175+6*i,189+i*5,204].map(t=>Math.exp(-(((f-t)/5)**2))))
    ball.position.y=p.y+.035*Math.sin(i+f*.064)+energy*.13
    ball.material.emissive.setRGB(energy*2.2,.16*energy,.031*energy)
    ball.scale.setScalar(1-.25*energy)
  })
 })
 const sky=mesh(new T.SphereGeometry(40,40,24),`
   void main(){
     float k=smoothstep(.18,.52,st.y);
     gl_FragColor=vec4(.004,.115,.241,k*.5);
   }`,{},0,undefined,true)
 sky.material.side=T.BackSide
 // A cool wash across the far floor brings the horizon up without bleaching the foreground.
 const wash=mesh(new T.PlaneGeometry(66,66),`
   void main(){
     float far=pow(smoothstep(.38,.73,st.y),1.5);
     gl_FragColor=vec4(vec3(.001,.072,.133)*far,1.);
   }`,{},1)
 wash.rotation.x=-pi/2;wash.position.y=.002
 function glint(f,p,r,hot=gold){
  burst(f,p,1.98*r,2.38,hot,6)
  for(let j=0;j<4;j++){
   const a=pi*(.25*j+.06)
   cut(f-2,4,p,V(Math.cos(a),Math.sin(a),.04),r*(j%2?.39:.74),r*.119,2.4,j%2?hot:pearl)
  }
  scatter(f-1,p,31,.071*r,21,1.71,.64)
 }
 function sweep(a,b,d,p,q,lift,width,tint,depth=0){
  const w=q.clone().sub(p).normalize()
  const n=V(-w.z,0,w.x)
  const path=k=>{
   const at=p.clone().lerp(q,k)
   at.y+=Math.sin(pi*k)*lift
   at.addScaledVector(n,Math.sin(pi*k)*depth)
   const dir=V(-w.x*pi*lift*Math.cos(pi*k),p.distanceTo(q),-w.z*pi*lift*Math.cos(pi*k)).normalize()
   return [at,dir]
  }
  curve(a,b-a,1,d,width,path,2.55,1,tint)
  curve(a,b-a,1,d,.27*width,path,2.7,0,pearl)
 }
 function dash(a,b,p,q){
  const v=q.clone().sub(p).normalize(),normal=V(-v.z,0,v.x)
  for(const i of [-1,0,1]){
   const d=normal.clone().multiplyScalar(i*.127)
   const from=p.clone().add(d),to=q.clone().add(d)
   const path=u=>[from.clone().lerp(to,u),normal]
   curve(a,b-a,1,8,.085,path,1.92,0,cyan)
   const m=mesh(new T.PlaneGeometry(1,1),`void main(){float s=sin(st.x*3.14159);gl_FragColor=vec4(.004,.006,.015,gain*s*s);}`,{},2,undefined,true)
   m.position.copy(from).lerp(to,.5)
   m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v,normal,v.clone().cross(normal)))
   schedule(m,b-2,b+34,(t,u)=>{m.scale.set(from.distanceTo(to),.12*(1-u),1);m.u.gain.value=.94*(1-u)})
  }
  const wedge=mesh(new T.ConeGeometry(.46,2.43,9,1),`
    void main(){float d=sin(st.y*3.14159);
    gl_FragColor=vec4((hue+white*pow(d,4.))*gain*.8,1.);}`,{hue:cyan},6)
  wedge.quaternion.setFromUnitVectors(V(0,1,0),v)
  schedule(wedge,a-1,b+2,(t,u)=>{wedge.position.copy(p).lerp(q,u);wedge.u.gain.value=2.15*Math.sin(pi*u)})
 }
 function cloud(f,p,size,count,color){
  const m=mesh(new T.PlaneGeometry(1,1),`uniform float time;
    void main(){vec2 p=st*2.-1.;float r=length(p);float a=atan(p.y,p.x);
    float w=sin(a*7.+time*4.+sin(11.*a-r*4.))*.12+sin(a*14.-time)*.043;
    float g=smoothstep(.92,.15,r+w);gl_FragColor=vec4(hue*(1.15-r*.54),gain*g);}`.replace('smoothstep(.92,.15,r+w)','(1.-smoothstep(.15,.92,r+w))'),{hue:color,time:0},2,
    'varying vec2 st;void main(){st=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}',true)
  schedule(m,f,f+count,(t,u)=>{m.position.copy(p);m.position.y+=.39*u;m.scale.setScalar(size*(.43+u));m.u.time.value=u;m.u.gain.value=.77*(1-u)**1.6})
 }
 glint(22,P,1.39,ice)
 burst(29,P,1.63,.92,cyan)
 dash(25,35,P,A)
 for(let j=0;j<9;j++)cloud(28+rand()*4,P.clone().add(V(rand()-.48,-.56,rand()-.1)),1.61,22,V(.18,.18,.23))
 sweep(29,36,13,C,A,1.06,.27,gold,.49)
 sheet(29,36,50,A,1.66,.71,-.1,pi+.3,[.15,.41,0],foam,pearl,2.3)
 for(let j=0;j<29;j++){
  const a=pi*(j+.5)/29
  cloud(31+j*.135,A.clone().add(V(Math.cos(a)*1.63,Math.sin(a)*1.76,0)),.93+rand()*.32,20,foam)
 }
 glint(36,A,2.55,red)
 burst(36,A.clone().add(V(.32,.63,.16)),3.88,3.4,foam)
 burst(36,A.clone().add(V(-.72,.24,.1)),2.73,2.09,ice)
 burst(44,A.clone().add(V(.07,.32,.02)),3.49,2.2,V(.26,.36,1))
 sweep(29,36,16,V(.18,.17,-.33),A,1.15,.49,foam,-.3)
 for(let i=0;i<3;i++)sheet(34+i*3,39+i*4,63+i*2,A,1.04+.17*i,.29,-2.54,3.48,[-.91,.49,i*.99],gold,pearl,1.94)
 burst(51,A,3.14,1.52,V(.18,.05,1),14)
 cloud(47,A,2.67,28,V(.063,.051,.23))
 dash(65,73,A,B);glint(73,B,1.39)
 burst(74,V(1.23,.99,-.56),3.54,3.1,ice,6)
 sweep(69,74,6,V(.04,1.03,-.57),B,.32,.89,ice,.16)
 sweep(65,73,13,A,B,.53,.235,gold,.54)
 dash(71,83,B,C);glint(81,C,1.26)
 sweep(72,81,14,B,C,1.22,.235,gold,-.65)
 burst(82,V(-1.39,.93,.02),2.46,1.36,cyan)
 sweep(74,82,12,B,C,-.34,.163,cyan,.92)
 dash(83,94,C,P)
 for(let j=0;j<2;j++)sheet(76+7*j,82+6*j,95+j*5,C,1.23,.57,-1.95,2.54,[-.4,-.52,.74+j*.78],gold,pearl,2.26,V(-.32,0,.44))
 sheet(81,88,99,C,1.64,.71,2.93,-.68,[.14,-.11,-.4],red,gold,2.52)
 for(const f of [74,82,88,99])glint(f,guide(f),1.35,f===99?red:gold)
 const heel=P.clone().setY(.13)
 sheet(89,99,112,heel,1.66,.413,-1.31,4.84,[-1.53,.46,.04],red,gold,2.33)
 scatter(94,heel,87,.094,24,1.51,.69)
 ripple(94,24,heel,1.33,.32,red)
 // Camera cut. Relative world trails behind the shoulders remain visible from the other angles.
 for(let j=0;j<32;j++){
  const p=P.clone().add(V(rand()*2.5-1.24,rand()*1.33-.62,-.76-rand()*.63))
  const a=100+j*1.61
  cut(a,7+rand()*11,p,V(.84,-.59,.09),.32+rand()*.86,rand()*.104+.034,1.86,j%3?red:gold)
 }
 const bg=mesh(new T.PlaneGeometry(8,6),'void main(){gl_FragColor=vec4(.004,.007,.031,gain);}',{},1,undefined,true)
 bg.position.copy(P).add(V(0,.23,-1.83))
 schedule(bg,101,158,(t,u)=>{bg.u.gain.value=.9})
 const full=mesh(new T.PlaneGeometry(2,2),`uniform float mode,time;
 void main(){
  vec2 p=(st-vec2(.44,.39))*vec2(1.77,1.);
  float r=length(p);float a=atan(p.y,p.x);
  float bars=abs(p.y)*abs(p.x+.037);
  float ring=abs(r-.326+.013*sin(8.*a+time));
  float star=step(bars,mix(.059,.033,smoothstep(5.,9.,time))+.043*exp(-8.*r)) +step(r,.212+.074*sin(11.*a+time*.7))+
   step(ring,.002+.01*step(.35,sin(a)))+step(abs(sin(9.*a)),.012/max(r,.016))*step(r,.59);
  float strength=min(1.,star);
  vec3 light=mix(vec3(0.),vec3(.99),mode<1.5?1.-strength:strength);
  if(mode>2.5)light=vec3(1.);
  if(mode<.5)light=vec3(1.,.61,.16)*(.016/(.001+bars)+.036/(.001+r*r));
  gl_FragColor=vec4(light,gain);
 }`,{mode:0,time:0},101,'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',true)
 full.material.depthTest=false
 schedule(full,153,170,(t,u,f)=>{
  full.u.time.value=t;full.u.mode.value=f<158?0:f<163?1:f<165?2:f<169?1:3
  full.u.gain.value=f<158?(.44+.56*ramp(f,153,157)):1
  if(f>=165&&f<169){full.u.mode.value=3;full.u.gain.value=0}
 })
 fx.lens(165,169,V(0,0,0),()=>1)
 burst(170,P,1.75,1.24,cyan,10)
 cut(169,11,P,V(1,0,0),2.5,.035,1.21,cyan)
 const near=V(.12,.22,1.66)
 for(const [f,p,q,lift,depth] of [[170,B,A,.63,.44],[176,A,B,.53,-.36],[181,B,A,1.49,.65],[188,A,C,.98,.86],[193,C,B,1.56,-.51],[198,B,near,1.62,-.68],[199,C,near,1.94,.65]]){
  sweep(f-6,f,17,p,q,lift,f>=198?.6:.258,f===199?foam:gold,depth)
  glint(f,q,f>=188?1.42:1.12,gold)
 }
 for(const [f,p] of [[181,B],[188,A],[188,B],[193,C],[198,A],[198,B],[219,A],[219,B]]){
    burst(f,p, f===219?1.3:2.32,f===219?.81:2.3,red,8)
 }
 sheet(191,198,207,V(-1.53,1.25,-.16),1.62,.66,3.43,.04,[.03,.11,-.19],foam,pearl,3.6)
 sheet(192,201,211,V(.79,1.42,-.16),2.43,.45,-1.49,2.28,[.78,.98,-.19],gold,pearl,3.8)
 burst(201,V(2.79,1.07,-.1),3.36,1.91,red,7)
 for(const sign of [-1,1]){
  const a=V(sign*2.25,.07,1.65)
  const q=V(-sign*1.33,.068,-1.24)
  sweep(198,204,12,q,a,.08,.306,red)
  for(let j=0;j<10;j++){
   const p=q.clone().lerp(a,j/9)
   cut(201+rand()*2,6+rand()*4,p,V(sign*.58,.79,.14),.29+rand()*.31,.145,2.31,red)
   cloud(203+j*.34,p,1.78,42,V(.134,.12,.135))
  }
  glint(203,a,1.19,red);scatter(202,a,82,.131,39,1.51,.81)
 }
 for(const p of [A,B,C]){glint(204,p,.97,red);cloud(206,p,1.65,26,V(.14,.13,.13))}
 return fx
}
