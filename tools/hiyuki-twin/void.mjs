import {T,V,pi,tau,paint,ramp} from './brush.mjs'
import {sample} from './curve.mjs'
export function create(trace){
 const purple=V(.51,.012,1),edge=V(1,.29,1),ink=V(.078,.001,.143),pink=V(.96,.02,.83),grey=V(.83,.79,.9)
 const fx=paint(trace,purple)
 const {root,updates,rand,sheet,scatter,burst,ripple,cut,lens,gliss,plume,pool}=fx
 const block=new T.Mesh(new T.CylinderGeometry(.302,.302,1.13,48),new T.MeshStandardMaterial({color:0x757382,roughness:.61,metalness:.13}))
 block.castShadow=true;block.receiveShadow=true;root.add(block)
 const flight=[[0,-.34,.565,0],[150,-.34,.565,0],[156,-.07,.81,-.22],[165,.078,1.79,-.49],[174,.292,2.154,-.83],[181,.52,2.065,-1.14],[188,.84,1.69,-1.45],[197,1.25,.97,-1.69],[208,1.59,.304,-1.571],[213,1.8,.391,-1.68],[220,1.922,.304,-1.571],[232,2.02,.304,-1.571],[360,2.02,.304,-1.571]]
 updates.push(f=>{
  const [x,y,a]=sample(flight,f)
  block.position.set(x,Math.max(y,Math.abs(Math.cos(a))*.565+.302*Math.abs(Math.sin(a))),.024+.42*ramp(f,192,210))
  block.rotation.set(0,-.27*ramp(f,151,219),a)
 })
 const lilac=V(.91,.61,1),plum=V(.42,.009,.76)
 for(const [a,b,h,e,k,tilt] of [[58,62,83,97,1,.04],[93,99,118,133,-1,.49],[114,120,138,157,1,-.62]]){
   const p=V(-1.19,.73,.05)
   // Ground slashes are pitched across the torso. The third cuts the second in an X.
   const angles=k===1?[2.54,-2.38]:[-2.29,2.21]
   const stroke=plume(a,b,h,e,p,1.13,.747,angles,[-1.526,.04,0],V(.078,0,.14),plum,lilac,1.087,1.)
   stroke.rotateOnWorldAxis(V(0,0,1),tilt)
   const streak=plume(a+1,b+1,h,e-2,p,.99,.29,[angles[0]+k*.21,angles[1]+k*.17],[-1.53,.12,0],V(.06,.01,.12),purple,edge,1.19)
   streak.rotateOnWorldAxis(V(0,0,1),tilt)
   pool(a,b+5,e+2,V(-1.1,0,.12),1.96,purple,1.73)
   scatter(b,V(-.39,.57,.02),26,.081,17,1.2,.51)
 }
 gliss(54,66,5,.156,1.24)
 gliss(71,111,5,.092,1.12,lilac)
 gliss(114,158,5,.116,1.02,lilac)
 burst(89,V(-1.25,.84,.17),2.54,1.74,purple,4)
 burst(99,V(-1.03,.59,.07),2.38,1.76,pink,2.5)
 burst(120,V(-1.14,.47,.08),2.37,1.07,purple,2.3)
 const c=V(-.63,1.157,.03)
 plume(151,156,174,193,c,1.153,.61,[-3.48,1.49],[.09,-.2,.07],V(-.085,.07,0),plum,lilac,1.21,.99)
 sheet(152,156,187,c,1.33,.21,-3.28,1.63,[0,-.25,.14],purple,edge,1.26)
 pool(151,156,186,c,1.64,purple,1.02)
 burst(156,V(-.17,.89,.07),2.21,1.77,purple,2.1);scatter(154,V(-.15,.12,0),67,.105,32,2.2,.7)
 gliss(162,176,5,.107,1.15,lilac)
 gliss(176,194,7,.21,1.39,lilac)
 // The first loop rolls over the airborne body, then its leading edge travels down.
 for(const [a,b,h,e,y,r,tilt,from,to] of [
    [174,178,179,184,2.02,1.28,-1.51,3.61,-1.78],
    [177,181,181.5,186,1.66,1.41,-.67,3.36,-2.21],
    [180,184,185,191,1.38,1.41,-.26,2.77,-3.08],
    [186,188,189,194,1.08,1.47,.21,.29,-5.43],
    [187,190,191,195,.94,1.43,.39,-1.62,-7.49],
    [191,193,197,199,.78,1.38,.23,-1.88,-7.48]]){
   const p=V(-.15+(a-174)*.039,y,.09)
   const turn=[tilt,-.17,.38],slide=V(.24,-.21,.06)
   plume(a,b,h,e,p,r,.784,[from,to],turn,slide,plum,b===178?grey:lilac,b===188?1.68:1.43,1)
   sheet(a,b,e,p,r-.27,.106,from,to,turn,purple,grey,1.35,slide)
 }
 burst(188,V(.31,1.57,.18),2.88,1.69,pink,4)
 burst(192,V(-.07,.94,.18),2.35,1.06,pink,4)
 // Suppress normal colour completely during the ten monochrome frames.
 const before=[...root.children]
 updates.push(f=>{
   for(const m of before){
     if(m.isInstancedMesh)m.visible=f<198||f>=208
     else if(f>=198&&f<208&&m.u)m.visible=false
   }
 })
 lens(198,208,V(.0005,.0004,.0009),()=>1)
 const stone=V(.59,.59,.59),ash=V(.96,.96,.96)
 for(let i=0;i<9;i++){
   const r=1.26+rand()*.44, a=rand()*.39
   plume(196,198,200,204,V(.59,.72,.1),r,.29+rand()*.47,[3.82+a,-.42-a],[.16,-.14,.13],V(.17,-.23,0),stone,ash,.99,.38)
   sheet(196,198,207,V(.51,.78,.15),.51+.454*rand(),.039,a*6,a*6+4.32,[.16,-.14,.13],stone,ash,.68,V(.27,-.4,0))
 }
 for(let i=0;i<7;i++){
   plume(199+i*.24,202+i*.65,206.6,208,V(.49,.27,.19),1.11+i*.212,.29+rand()*.16,[2.54-rand()*.73,-.11-rand()*.51],[.14,.06,-.14+rand()*.34],V(.59,-.12,0),stone,ash,1.32,.4)
 }
 cut(196,10,V(-1.21,.24,.07),V(.97,-.18,0),1.97,.037,1.04,ash)
 for(let j=0;j<24;j++){
   const p=V(.47+rand()*2,.52+rand()*.69,.21)
   const slash=cut(205+rand(),1.4,p,V(0,1,0),.15+.58*rand(),.046,1.02,ash)
   updates.push(f=>{if(f>=208)slash.visible=false})
 }
 const hit=V(1.34,.059,-.12)
 for(let i=0;i<4;i++){
   const m=plume(206,208,208.5,218,V(1.49,.075,.39),2.12+i*.273,1.26-i*.224,[1.41+.079*i,-.47],[.15,-.27,.24],V(3.14,.03,2.69),plum,lilac,1.46-i*.153,.69)
   updates.push(f=>{if(f>=206&&f<208)m.visible=false
     if(f>=208&&f<220)m.position.set(1.49+4.2*ramp(f,210,220),.075,.39+3.92*ramp(f,210,220))})
 }
 plume(207.98,208,216,234,V(.41,.061,.28),1.27,.72,[1.42,3.77],[.05,.2,.12],V(-.14,-.29,.06),plum,lilac,1.46)
 pool(208,210,230,hit,2.16,purple,1.14)
 cut(208,5,hit.clone().setX(-.83),V(.967,-.006,.37),2.28,.052,1.82,edge)
 gliss(208,219,6,.115,1.28,lilac)
 burst(209,V(3.47,.67,1.02),3.54,1.79,edge,1.94)
 scatter(208,hit,188,.164,45,1.65,.84,.0046)
 ripple(208,27,hit,2,.56)
 for(let i=0;i<95;i++){
  const u=i/95,dir=V(1,0,.867).normalize(),p=hit.clone().addScaledVector(dir,7*u)
  p.z+=(rand()-.5)*.29
  const rock=new T.Mesh(new T.DodecahedronGeometry(.025+.13*rand()),new T.MeshStandardMaterial({color:0x191524,roughness:.85}))
  rock.position.copy(p);rock.rotation.set(rand()*3,rand()*3,rand()*3);root.add(rock)
  const h=rand()*.7
  fx.schedule(rock,208+u*17,360,(t,u)=>{rock.position.y=.018+Math.max(0,t*(16-t))*.014*h;rock.scale.setScalar(1-.3*u)})
 }
 const crack=fx.mesh(new T.PlaneGeometry(8,.51),`uniform float edge;
 void main(){float x=st.x;float d=abs(st.y-.5+.04*sin(x*72.)+.05*sin(x*175.));float a=(1.-smoothstep(edge,edge+.036,x))*gain;
 gl_FragColor=vec4(hue*a*(exp(-16.*d)*2.+.32*exp(-4.*d)),1.);}`,{edge:0},5)
 crack.rotation.order='YXZ';crack.rotation.set(-pi/2,-.714,0);crack.position.copy(hit).add(V(3.02,.048,2.62))
 fx.schedule(crack,208,305,(t,u,f)=>{crack.u.edge.value=ramp(t,0,16);crack.u.gain.value=2.07*(1-ramp(f,268,305))})
 return fx
}
