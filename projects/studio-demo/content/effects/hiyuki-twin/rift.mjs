import * as T from 'three'
import {V,pi,tau,ramp,clamp,field} from './effects.mjs'
import {source} from './jade.mjs'
const local=f=>f-source
export function create(trace){
 const fx=field(trace,true),{root,light,rand,mesh,schedule,updates,guide,hue,white}=fx
 const mint=V(.085,1,.45), lime=V(.54,1,.33), frost=V(.87,1,.96),gold=V(1,.68,.29)
 const arc=(f,...a)=>fx.arc(local(f),...a),cut=(f,...a)=>fx.cut(local(f),...a)
 const flash=(a,b,c,...rest)=>{
   const glow=fx.flash(local(a),local(b),local(c),...rest)
   // The flare is optical, independent of geometry occlusion at the near floor.
   glow.material.depthTest=false
   return glow
 }
 const scatter=(f,...args)=>fx.scatter(local(f),...args)
 const ripple=(f,...args)=>fx.ripple(local(f),...args)
 // 3D brush made from two banks. A dark inner stroke breaks up under high frequency striation.
 const ink=`uniform float head,tail,t; void main(){
   float u=st.x,v=st.y; float a=smoothstep(tail,tail+.13,u)*(1.-smoothstep(head-.16,head,u));
   float grain=sin(v*154.+3.*sin(u*6.+t*.2)+1.2*sin(u*27.))*.5+.5;
   float rim=v+.05*sin(u*19.+t*.11)+.037*grain;
   float e=smoothstep(.1,.34,rim)*(1.-smoothstep(.85,1.,rim));
   vec3 c=mix(vec3(.003,.012,.014),hue,.09*grain+.4*pow(rim,6.));
   gl_FragColor=vec4(c,.96*a*e*gain);
 }`
 function brush(f,rise,life,center,r,from,to,rot,width){
   const q=new T.Quaternion().setFromEuler(new T.Euler(...rot)),g=new T.PlaneGeometry(1,1,96,1)
   for(let k=0;k<=96;k++){
      const u=k/96,a=from+u*(to-from),dir=V(Math.cos(a),0,Math.sin(a)).applyQuaternion(q)
      for(let j=0;j<2;j++){
        const p=center.clone().addScaledVector(dir,r+.047-j*width*(.72+.28*Math.sin(pi*u)))
        g.attributes.position.setXYZ(k+j*97,...p.toArray())
      }
      if(k%2===0)scatter(f+rise*u,center.clone().addScaledVector(dir,r-.12),3,.051,24,.86,1.04,.00073)
   }
   const stroke=mesh(g,ink,{head:0,tail:0,t:0},2,undefined,true)
   schedule(stroke,local(f),local(f+life),(t,u)=>{
     stroke.u.head.value=t/rise+.17;stroke.u.tail.value=-.12+1.08*ramp(t,rise*.9,life)
     stroke.u.gain.value=1-ramp(u,.55,1);stroke.u.t.value=t
   })
   arc(f,rise,2,life-rise-2,.446,center,r,from,to,rot,.94,1,mint)
   arc(f+.6,rise,2,life-rise-4,.159,center,r+.035,from,to,rot,1.03,0,lime)
 }
 // Soft, elongated lens scatter centered on a world position. No light card is cut by the floor.
 function radiance(f,d,point,w,h,angle,power,tint=mint){
   const m=mesh(new T.PlaneGeometry(w,h),`void main(){
     vec2 v=st*2.-1.;float s=dot(v,v);
     gl_FragColor=vec4(hue*gain*exp(-s*3.66)*(1.-smoothstep(.67,1.,s)),1.);
   }`,{hue:tint,angle},6,`uniform float angle;varying vec2 st;void main(){
    st=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
    p.xy+=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*position.xy;
    gl_Position=projectionMatrix*p;
   }`)
   m.position.copy(point);m.material.depthTest=false
   schedule(m,local(f-d*2),local(f+d*2),(t,u,frame)=>{
     m.u.gain.value=power*Math.exp(-(((frame-local(f))/d)**2))
   })
 }
 radiance(339,6,V(1.68,1.11,.37),3.12,8.73,-.09,1.04)
 radiance(385,7,V(.86,.96,.17),4.6,6,-.31,.97)
 radiance(424,3,V(.38,.85,.24),4.2,2.92,-.47,.64,frost)
 radiance(471,5,V(.74,2.62,-.65),7.27,2.23,-.61,1.32)
 radiance(500,2.4,V(.28,.44,.52),10.12,7.6,.1,.98)
 radiance(729,3,V(.01,1.1,.08),11.62,8.31,.05,1.27,frost)
 radiance(784,3,V(2.18,1.3,.21),4.25,10.94,.13,1.46,lime)
 radiance(828,1.83,V(-.29,1.55,.12),18,9,0,.8,frost)
 radiance(844,1.83,V(-1.39,1.32,.41),12.2,4.5,-.42,1.85)
 radiance(853,3,V(.47,1.24,.25),3.82,8.9,-.22,.87)
 cut(840,8,V(-.96,1.21,.56),V(.96,-.28,.29),8.1,.71,2.3)
 cut(781,8,V(2.21,1.27,.26),V(-.17,.99,.18),3.72,.58,1.73,lime)
 // Projected slash plane and its detached bright edge have different lifetimes.
 brush(327,12,34,V(-.19,1.14,-.01),1.78,-2.17,1.8,[.46,0,-.15],.42)
 cut(331,23,V(1.85,1.04,.09),V(.04,.93,.16),3.88,.29,1.8)
 flash(326,339,353,V(1.58,1.24,.33),3.06,.96,.32)
 scatter(334,V(1.62,1.76,-.1),58,.099,29,1.1,.83,.0023)
 brush(377,11,32,V(.012,.98,.02),1.86,3.7,-.64,[.47,0,.32],.51)
 cut(379,24,V(1.66,.91,.19),V(.12,.99,-.18),3.44,.46,1.56)
 cut(384,13,V(.41,.19,1.14),V(.92,.16,-.03),2.48,.246,1.54,lime)
 flash(373,385,398,V(1,.21,.8),3.54,1.22,.33)
 ripple(373,26,V(.11,.014,.16),1.71,.77)
 // Forward puncture: the point travels out of the grip, with rings receding back along the axis.
 const thrust=V(.67,-.15,.73).normalize(), origin=V(-.19,.86,.21)
 const impact=origin.clone().addScaledVector(thrust,2.21)
 cut(426,19,impact,thrust,2.64,.38,1.83)
 for(let i=0;i<6;i++){
   const c=impact.clone().add(V((rand()-.5)*.31,(rand()-.5)*.33,(rand()-.5)*.24))
   cut(423+rand()*3,10+rand()*13,c,thrust,1.7+rand(),.085,.85,i%2?lime:frost)
 }
 for(let i=0;i<3;i++)arc(425+i*2,4,1,10,.19,origin.clone().addScaledVector(thrust,i*.48),.87-i*.11,-.7,5.74,[1.4,.77,.03],.48,0,frost)
 flash(421,424,435,V(.66,.76,1.19),3.81,.62,.12)
 scatter(424,impact,75,.153,25,.8,1.18,.001)
 brush(460,12,29,V(0,1.04,.31),2.18,3.86,6.96,[.72,.11,-.62],.43)
 cut(464,20,V(.85,2.31,-.58),V(.81,-.47,.52),3.58,.52,1.63)
 flash(459,471,483,V(.71,1.83,-.26),2.91,.69,.13)
 // Wide spin with a second narrow cutting edge and shed flecks left in world space.
 const floor=V(.06,.018,.18)
 brush(494,23,51,V(0,.93,.14),4.29,-3.1,3.81,[.026,.08,.093],.49)
 for(let i=0;i<3;i++)arc(495+i,14+i,1,17,.115,V(0,.93,.14),3.87+i*.29,-3.27,3.28,[.02,.08,-.15+i*.12],1.13,0,i===2?mint:lime)
 ripple(497,31,floor,3.89,.38)
 flash(497,500,512,V(.18,.55,.07),6.81,.38,.02)
 // Floor scars are finite meshes with a thin incandescent edge that cools into a charcoal mark.
 function scar(frame,to,x,z,angle,dist,width){
    const m=mesh(new T.PlaneGeometry(dist,width,1,1),`uniform float age;
      void main(){float a=st.x,v=abs(st.y-.5)*2.;float h=sin(a*3.14159);float w=.6*h+.15*sin(a*21.)+.08*sin(a*56.);
      vec3 c=mix(vec3(.006,.009,.014),hue,exp(-age*.049)*smoothstep(.16,.53,v));
      gl_FragColor=vec4(c,(1.-smoothstep(w,w+.28,v))*gain);}`,{age:0},1,undefined,true)
    m.rotation.order='YXZ';m.rotation.set(-pi/2,angle,0);m.position.set(x,.011+rand()*.003,z)
    schedule(m,local(frame),local(to),(t,u)=>{
      m.u.age.value=t;m.u.gain.value=ramp(t,0,2)*(1-ramp(u,.64,1))*.94
      m.scale.x=.41+.59*ramp(t,0,5)
    })
 }
 scar(386,514,-.6,1.15,-.34,1.73,.081)
 scar(424,550,1.12,1.39,-.74,3.11,.093)
 // Polar flow: two crossing filaments feed a rising vortex. Noise is advected, not frame-random.
 const flow=`uniform float time,mode;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){
   vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),u.x),u.y);
 }
 float fbm(vec2 p){return noise(p)*.52+noise(p*2.15)*.27+noise(p*4.71)*.14+noise(p*9.2)*.07;}
 void main(){
  vec2 p=st*2.-1.; float r=length(p),a=atan(p.y,p.x),t=time;
  vec2 dir=vec2(cos(a+r*3.+t*.06),sin(a+r*3.+t*.06));
  float n=fbm(dir*(2.4+3.2*r)+t*.027);
  float q=fbm(p*7.+n*3.+vec2(-t*.017,t*.006));
  float crease=abs(sin(2.*a+r*3.+n*2.7+t*.018));
  float curl=exp(-crease*3.6)*q;
  float band=exp(-abs(r-.36+.18*(n-.5))*17.)*.48;
  float stroke=exp(-abs(p.y+p.x*.67+.17*(q-.5))*10.);
  float k=(.26*n+.88*curl+band+stroke*.93)*smoothstep(.19,.66,q+n*.18);
  if(mode>0.) k=(.12+q*q)*(.4+smoothstep(.26,.81,n)*2.4)*pow(max(0.,.55+.45*sin(a*19.+n*3.+t*.02)),1.6)*exp(-abs(r-.64+.22*(q-.5))*4.);
  gl_FragColor=vec4(mix(hue,white,.45*pow(n,3.))*k*gain*(1.-smoothstep(.51,1.,r)),1.);
 }`
 function fieldPlane(start,duration,y,scale,tilt,mode){
   const m=mesh(new T.PlaneGeometry(scale,scale),flow,{time:0,mode},2)
   if(!mode && y>1)m.material.depthTest=true
   m.rotation.x=tilt;m.position.set(0,y,.07)
   schedule(m,local(start),local(start+duration),(t,u,f,low)=>{
     m.visible=!low||!mode
     m.u.time.value=t
     m.u.gain.value=mode?ramp(t,0,7)*(1-ramp(u,.77,1))*1.03:ramp(t,0,7)*(1-ramp(u,.56,.98))*(1.04+.09*Math.sin(t*.14))
     m.scale.setScalar(mode?.56+.57*ramp(u,0,.52):.76+.24*ramp(u,0,.31))
   })
 }
 fieldPlane(604,144,.055,9.74,-pi/2,0)
 fieldPlane(607,135,1.14,5.51,-.22,0)
 fieldPlane(728,104,.052,7.96,-pi/2,1)
 const core=V(0,1.51,.05)
 flash(605,650,732,core,8.86,.54,.02,1.05)
 for(let i=0;i<15;i++){
   const a=609+i*7.2
   arc(a,8,2,17,.224,core,1.37+rand()*.68,-1.5,1.55,[rand()*pi,rand()*pi,rand()*pi],.92,0,i%2?mint:lime)
   scatter(a,core,11,.104,37,1.75,.9,.00185)
 }
 cut(646,13,V(1.68,1.14,.36),V(.56,-.65,.42),2.14,.386,1.48,lime)
 flash(642,652,664,V(1.84,1.18,.59),3.57,.96,.15)
 flash(724,729,742,V(0,1.21,.14),7.83,2.62,.85)
 ripple(724,38,floor,4.46,.37,lime)
 scatter(728,core,169,.221,49,1.33,1.47,.0037)
 for(let i=0;i<37;i++){
   const a=tau*i/37,ray=V(Math.cos(a),(rand()-.43)*.83,Math.sin(a)).normalize()
   const m=cut(727+rand()*5,9+rand()*8,core.clone(),ray,.24+rand()*.74,.18+rand()*.39,1.47,i%4?mint:lime)
   updates.push(f=>{if(m.visible)m.position.copy(ray).multiplyScalar((f-local(727))*.27)})
 }
 // Seven short, staggered great-circle segments. A moving head traces each orbit and sheds gold sparks.
 for(let i=0;i<7;i++){
   const begin=[748,755,763,775,781,795,802][i], radius=[2.41,2.63,2.76,2.62,2.59,2.94,2.73][i]
   const rot=[.53+i*.26,.131+i*1.21,.43+i*.19], angle=-pi*.82+i*1.21
   const q=new T.Quaternion().setFromEuler(new T.Euler(...rot))
   const center=V(0,1.28,.02)
   const path=k=>V(radius*Math.cos(k),0,radius*Math.sin(k)).applyQuaternion(q).add(center)
   const m=arc(begin,19,5,18,.445,center,radius,angle,angle+tau*.91,rot,1.4,0,i%2?lime:mint)
   arc(begin,19,4,18,.147,center,radius-.04,angle,angle+tau*.91,rot,.84,0,gold)
   updates.push(f=>{
     if(!m.visible)return
     const age=f-local(begin)
     m.u.tail.value=Math.max(-.22,(age-18)/23)
   })
   for(let j=0;j<31;j++)scatter(begin+j*.61,path(angle+j/31*tau*.91),2,.042,21,1.04,.85,.0016)
 }
 flash(779,784,791,V(.02,1.32,0),4.84,.58,.16)
 flash(801,806,814,core,4.03,1.25,.1)
 // Perspective cuts survive a short milky flash. Dark slits stay put after the glow subsides.
 flash(824,828,836,V(0,1.33,.67),9.28,2.56,.12,.33,frost)
 const whiteOut=mesh(new T.PlaneGeometry(2,2),`void main(){vec2 p=2.*st-1.;
 float k=exp(-dot(p,p)*.91)*gain; gl_FragColor=vec4(vec3(.88,.96,1.)*k,1.);}`,{},12,
 `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`)
 whiteOut.material.depthTest=false
 schedule(whiteOut,local(825),local(834),(t,u,f,low)=>whiteOut.u.gain.value=(low?.32:1.17)*ramp(t,0,3)*(1-ramp(t,3,9)))
 for(let i=0;i<27;i++){
   const t=i<7?827+i*1.3:836+(i-7)*2.16
   const pos=V((rand()-.5)*4.6,rand()*2.01,(rand()-.5)*4.29)
   const theta=rand()*tau
   const dir=V(Math.cos(theta),rand()-.44,Math.sin(theta)).normalize()
   const wide=i%6===0
   const m=cut(t,wide?10:8,pos,dir,wide?10:5.63,wide?.85:.143,wide?2.24:1.23,i%2?lime:mint)
   const black=mesh(new T.PlaneGeometry(14,.037),`void main(){gl_FragColor=vec4(.002,.006,.015,gain);}`,{},3,undefined,true)
   black.position.copy(pos);black.quaternion.setFromUnitVectors(V(1,0,0),dir)
   schedule(black,local(t+1),local(t+38),(age,u)=>black.u.gain.value=.84*(1-ramp(u,.2,1)))
   scar(t+1,1076+rand()*58,pos.x,pos.z,-theta,2.6+rand()*3,.023+rand()*.04)
   if(i%3===0)scatter(t,pos,14,.236,24,.84,.69)
 }
 for(const [f,dir] of [[832,V(.79,-.37,.41)],[852,V(.09,.99,.31)]]){
   const p=V(.54,1,.19)
   cut(f-3,7,p,dir,8,1.12,2.62)
   flash(f-3,f,f+7,p,4.23,1.11,.22)
 }
 updates.push(t=>{
   const f=t+source
   for(const [k,d,a,x,y,z] of [
     [339,9,9,1.5,.86,.07],[385,11,10,1.22,.53,.13],[424,6,11,.59,.89,.65],[471,7,9,-.22,1.59,-.06],
     [500,6,21,0,1.38,0],[652,57,16,0,1.82,.71],[729,5,33,0,1.31,.43],[784,33,12,0,1.07,0],[828,4,31,.1,1.6,.09],[852,6,13,.25,1.27,.33]
   ]){
     const power=a*Math.exp(-(((f-k)/d)**2))
     if(power>light.intensity){light.intensity=power;light.position.set(x,y,z)}
   }
 })
 return fx
}
