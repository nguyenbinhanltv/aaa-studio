import {T,V,pi,tau,paint,ramp} from './brush.mjs'
export function create(trace){
 const gold=V(1,.43,.064),cyan=V(.015,.57,1),pearl=V(1,.84,.53),foam=V(.16,1,.88),red=V(1,.05,.007),ice=V(.53,.88,1)
 const fx=paint(trace,gold),{mesh,schedule,burst,guide,sheet,scatter,updates,rand,curve,root,cut,ripple,gliss,plume}=fx
 const A=V(2.99,1.23,-2.35),B=V(4.54,1.13,-.63),C=V(-1.73,1.186,-.79),P=V(-2.34,.83,2.21)
 ;[A,B,C].forEach((p,i)=>{
  const ball=fx.orb(p,.326)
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
     gl_FragColor=vec4(.004,.15,.314,k*.68);
   }`,{},0,undefined,true)
 sky.material.side=T.BackSide
 // A cool wash across the far floor brings the horizon up without bleaching the foreground.
 const wash=mesh(new T.PlaneGeometry(66,66),`
   void main(){
     float far=pow(smoothstep(.38,.73,st.y),1.5);
     gl_FragColor=vec4(vec3(.002,.095,.178)*far+vec3(.001,.011,.024),1.);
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
   curve(a,b-a,2,11,.115,path,2.55,0,cyan)
   const m=mesh(new T.PlaneGeometry(1,1),`void main(){float s=sin(st.x*3.14159);gl_FragColor=vec4(.004,.006,.015,gain*s*s);}`,{},2,undefined,true)
   m.position.copy(from).lerp(to,.5)
   m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v,normal,v.clone().cross(normal)))
   schedule(m,b-2,b+34,(t,u)=>{m.scale.set(from.distanceTo(to),.12*(1-u),1);m.u.gain.value=.94*(1-u)})
  }
  const wedge=mesh(new T.ConeGeometry(.42,2.68,7,1),`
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
 // The blade starts a cold triangular wake. Its tip is the guide for the close-range strokes.
 glint(22,P,1.04,ice)
 burst(22,P,1.73,.91,cyan,2.5)
 gliss(21,33,6,.132,1.08,cyan)
 dash(27.75,34,P,A)
 for(const i of [-1,1]){
   const q=P.clone().add(V(.271*i,-.42,-.21*i))
   sweep(27.75,31,11,q,A,.26,.081,cyan,.23*i)
   sweep(27.9,31,7,q.clone().lerp(A,.34),A,.38,.24,foam,.354*i)
 }
 burst(30,P.clone().lerp(A,.43),3.32,2.18,foam,1.03)
 for(let j=0;j<9;j++)cloud(28+rand()*4,P.clone().add(V(rand()-.48,-.56,rand()-.1)),1.61,22,V(.18,.18,.23))
 sweep(31.5,36,12,C,A,1.06,.27,gold,.49)
 plume(30,34,36,42,A,1.86,.65,[-.1,pi+.3],[.15,.41,0],V(.12,.08,0),foam,pearl,1.88)
 for(let j=0;j<32;j++){
  const a=pi*(j+.5)/32
  cloud(30+j*.093,A.clone().add(V(Math.cos(a)*1.88,Math.sin(a)*1.85,0)),1.48+rand()*.39,13,V(.31,1.23,.91))
 }
 sweep(32,36,5,A.clone().add(V(-2.03,0,0)),A.clone().add(V(2.01,0,0)),1.72,.85,foam)
 glint(36,A,2.29,red)
 burst(36,A.clone().add(V(.38,.56,.16)),4.26,2.82,foam)
 burst(36,A.clone().add(V(-.91,.194,.1)),3.54,2.33,ice)
 burst(44,A.clone().add(V(-.23,.32,.02)),4.22,2.58,V(.26,.36,1),3)
 gliss(33,51,5,.137,1.37)
 plume(30,36,38,45,V(1.13,.744,-1.028),1.57,.59,[1.92,-1.22],[.15,.22,-.16],V(.01,0,0),foam,pearl,2.06)
 for(let i=0;i<3;i++)sheet(34+i*3,39+i*4,63+i*2,A,1.11+.17*i,.29,-2.54,3.48,[-.56,-.37,.61+i*1.02],gold,pearl,1.94)
 burst(51,A,3.47,1.52,V(.18,.05,1),14)
 cloud(47,A,2.67,28,V(.063,.051,.23))
 dash(65,73,A,B);glint(73,B,1.39)
 burst(74,V(.29,.99,-.56),3.21,2.75,ice,4)
 sweep(69,74,6,V(.03,1.03,-.57),B,.39,.94,ice,.16)
 sweep(65,73,12,A,B,.71,.228,gold,.54)
 dash(71,80,B,C);glint(81,C,1.21)
 sweep(72,81,13,B,C,1.14,.18,gold,-.67)
 burst(82,V(-2.12,.81,.32),3.28,2.04,cyan,2.3)
 sweep(77,82,7,C,P.clone().add(V(-.44,-.31,.77)),-.22,.41,cyan)
 sweep(74,82,12,B,C,-.34,.158,cyan,.92)
 dash(77,82,C,P)
 gliss(72,85,6,.159,1.12,pearl)
 gliss(85,99,5,.163,1.53,foam)
 for(let j=0;j<2;j++)plume(76+7*j,82+6*j,84+6*j,95+j*4,C,1.53,.65,[-1.84,2.31],[-.37,-.61,.56+j*.69],V(-.42,0,.69),gold,pearl,1.92)
 plume(81,88,90,98,C,2.26,.92,[3.24,-.7],[.09,-.29,-.55],V(-.12,-.07,.63),V(1,.244,.071),pearl,2.01)
 for(const f of [74,82,88])glint(f,guide(f),f===88?1.43:1.19)
 const heel=P.clone().setY(.13)
 glint(98,P.clone().add(V(-.45,-.37,0)),1.52,red)
 plume(91,98,98,101,heel,2.04,.78,[2.59,-3.34],[-1.48,.26,.03],V(0,.012,0),red,gold,2.54)
 scatter(94,heel,87,.094,24,1.51,.69)
 ripple(94,24,heel,1.33,.32,red)
 // Camera cut. Relative world trails behind the shoulders remain visible from the other angles.
 for(let j=0;j<44;j++){
  const p=P.clone().add(V(rand()*2.5-1.24,rand()*1.33-.62,-.76-rand()*.63))
  const a=100+j*1.17
  cut(a,6+rand()*10,p,V(.84,-.59,.09),.33+rand()*.8,rand()*.133+.049,1.37,j%3?gold:red)
 }
 const bg=mesh(new T.PlaneGeometry(12,9),'void main(){gl_FragColor=vec4(.004,.007,.031,gain);}',{},1,undefined,true)
 bg.rotation.y=.81;bg.position.copy(P).add(V(-1.51,.23,-1.85))
 schedule(bg,101,158,()=>{bg.u.gain.value=.96})
 fx.lens(101,154,V(.004,.024,.071),f=>.26+.17*(1-ramp(f,101,114)))
 const full=mesh(new T.PlaneGeometry(2,2),`uniform float mode,time;
 void main(){
  vec2 p=(st-vec2(.44,.39))*vec2(1.77,1.);
  float r=length(p);float a=atan(p.y,p.x);
  float bars=abs(p.y)*abs(p.x+.037);
  float ring=abs(r-.326+.013*sin(8.*a+time));
  float star=step(bars,.064-.007*smoothstep(8.,9.,time)+.011*sin(a*14.+time*.31)+.042*exp(-7.*r))+step(r,.212+.13*sin(15.*a+time*.74))+
   step(ring,.002+.01*step(.35,sin(a)))+step(abs(sin(9.*a)),.012/max(r,.016))*step(r,.59);
  float strength=min(1.,star);
  vec3 light=mix(vec3(0.),vec3(.99),mode<1.5?1.-strength:strength);
  if(mode>2.5)light=vec3(1.);
  if(mode<.5){
    float s=.031/(.001+abs(p.y)*(.023+abs(p.x)))+.04/(.011+r*r);
    light=vec3(1.,.51,.16)*s+vec3(1.)*exp(-abs(p.y)*15.)*1.44;
  }
  gl_FragColor=vec4(light,gain);
 }`,{mode:0,time:0},101,'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',true)
 full.material.depthTest=false
 schedule(full,153,170,(t,u,f)=>{
  full.u.time.value=t;full.u.mode.value=f<158?0:f<163?1:f<165?2:f<169?1:3
  full.u.gain.value=f<158?(.27+.73*ramp(f,153,157)):1
  if(f>=165&&f<169){full.u.mode.value=3;full.u.gain.value=0}
 })
 fx.lens(165,169,V(0,0,0),()=>1)
 burst(170,P,1.75,1.24,cyan,10)
 cut(169,11,P,V(1,0,0),2.5,.035,1.21,cyan)
 const near=V(-.66,.32,1.87)
 sweep(178,187,9,C.clone().add(V(-1.58,1.28,.11)),B,.08,.079,cyan)
 sweep(179,188,10,A,C,1.71,.205,foam,-.63)
 sweep(182,188,9,B,C,-.54,.197,pearl,1.)
 glint(188,B,1.19)
 burst(188,A,2.95,1.82,pearl,5)
 burst(188,C,3.24,1.97,pearl,5)
 glint(198,C,1.26,foam)
 burst(198,A.clone().add(V(-.28,.02,0)),3.75,2.46,pearl,2.15)
 burst(198,B,2.77,2.37,pearl,2.18)
 sweep(195,197,4,B,C.clone().add(V(0,-.47,.12)),-.18,.217,gold,.67)
 sweep(189,197,4,C,A.clone().add(V(.46,1.47,0)),-.89,.39,gold,.68)
 for(const [f,p,q,lift,depth] of [[170,B,A,.65,.44],[176,A,B,.59,-.36],[181,B,A,1.57,.65],[188,A,C,1.13,.86],[193,C,B,1.64,-.51],[197,B,near,1.48,-.68],[198,C,near,2.07,.65]]){
  sweep(f-6,f,f>=197?7:17,p,q,lift,f>=197?.477:.184,f===199?foam:gold,depth)
  glint(f,q,f>=188?1.26:1.06,gold)
 }
 for(const [f,p] of [[181,B],[188,A],[188,B],[193,C],[198,A],[198,B],[219,A],[219,B]]){
    burst(f,p, f===219?1.3:2.31,f===219?.81:2.05,red,7)
 }
 gliss(197,208,5,.137,1.47,pearl)
 plume(191,198,199,205,V(-1.63,1.23,.47),1.79,.803,[3.49,-.14],[.14,-.07,-.19],V(-.64,.19,.2),foam,pearl,2.72)
 plume(192,197,198,202,V(.51,.84,.42),2.44,.53,[2.86,-.41],[1.15,-.52,.11],V(.74,0,.87),gold,pearl,2.32)
 plume(199,201,204,210,V(1.46,.17,1.09),3.36,.68,[1.33,-.59],[.18,.17,.14],V(.04,-.13,.73),gold,pearl,2.38)
 burst(201,V(2.79,1.07,-.1),3.34,1.74,red,3)
 for(const sign of [-1,1]){
  const a=V(sign*2.25,.07,1.65)
  const q=V(-sign*1.33,.068,-1.24)
  sweep(200,202,9,q,a,.08,.112,red)
  for(let j=0;j<10;j++){
   const p=q.clone().lerp(a,j/9)
   cut(201+rand()*2,6+rand()*4,p,V(sign*.58,.79,.14),.29+rand()*.31,.145,2.31,red)
   cloud(203+j*.34,p,1.78,42,V(.134,.12,.135))
  }
  glint(201,a,1.01,red);scatter(202,a,82,.131,39,1.51,.81)
 }
 for(const p of [A,B,C]){glint(204,p,.82,red);cloud(206,p,1.65,26,V(.14,.13,.13))}
 return fx
}
