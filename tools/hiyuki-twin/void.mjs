import {T,V,pi,tau,paint,ramp} from './brush.mjs'
import {sample} from './curve.mjs'
export function create(trace){
 const purple=V(.51,.012,1),edge=V(1,.29,1),ink=V(.078,.001,.143),pink=V(.96,.02,.83),grey=V(.83,.79,.9)
 const fx=paint(trace,purple)
 const {root,updates,rand,sheet,scatter,burst,ripple,cut,lens}=fx
 const block=new T.Mesh(new T.CylinderGeometry(.302,.302,1.13,48),new T.MeshStandardMaterial({color:0x757382,roughness:.61,metalness:.13}))
 block.castShadow=true;block.receiveShadow=true;root.add(block)
 const flight=[[0,-.34,.565,0],[150,-.34,.565,0],[156,.01,1.02,-.32],[167,.35,1.84,-1.04],[177,.68,2.21,-1.62],[187,.92,1.98,-1.92],[198,1.36,1.05,-1.57],[208,1.65,.304,-1.571],[213,1.8,.391,-1.68],[220,1.922,.304,-1.571],[232,2.02,.304,-1.571],[360,2.02,.304,-1.571]]
 updates.push(f=>{
  const [x,y,a]=sample(flight,f)
  block.position.set(x,Math.max(y,Math.abs(Math.cos(a))*.565+.302*Math.abs(Math.sin(a))),.024)
  block.rotation.set(0,-.27*ramp(f,151,219),a)
 })
 for(const [f,peak,end,sign,bank,h] of [[57,62,94,1,.17,.66],[92,98,120,-1,-.29,.85],[114,119,147,1,.57,.81]]){
  const c=V(-1.09,h,.08),e=[-pi/2+.12,0,bank]
  sheet(f,peak,end,c,1.15,.79,-2.6*sign,2.35*sign,e,V(.22,.003,.36),pink,1.26)
  sheet(f+1,peak+1,end-3,c,1.29,.19,-2.35*sign,2.54*sign,e,purple,edge,1.42)
  sheet(f,peak,end-1,c,.94,.27,-2.72*sign,2.12*sign,e,V(.53,.007,.82),edge,1.59)
  ripple(f,end-f,c.clone().setY(.023),.86,.53)
  burst(peak,V(-.38,h,.02),1.27,.72,pink,8)
  scatter(peak,V(-.39,h,.02),34,.081,19,1.4,.54)
 }
 sheet(76,89,98,V(-1,.61,.05),1.11,.46,1,5.58,[-1.39,.1,.22],purple,edge,1.67)
 burst(89,V(-1.34,.13,.17),2.25,1.25,purple,6)
 burst(99,V(-.51,.43,.09),2.39,1.67,pink,6)
 burst(120,V(-1.15,.15,.08),1.67,1.06,purple,5)
 const c=V(-.62,1.23,0)
 sheet(150,156,180,c,1.37,.74,-2.13,1.57,[0,-.33,.16],V(.36,.005,.44),pink,1.62)
 sheet(152,157,186,c,1.46,.18,-2.36,1.07,[0,-.25,.18],purple,edge,1.38)
 burst(156,V(-.18,.48,.07),2.09,1.21);scatter(154,V(-.15,.12,0),77,.105,32,2.2,.7)
 for(const [a,b,e,r,angle] of [[168,180,196,1.23,.6],[177,187,202,1.46,-.48],[183,191,206,1.53,.08],[185,191,204,1.7,.32]]){
  const ctrl=V(.07,1.47,.15),turn=[0,angle,.15],slide=V(.69,-.27,0)
  sheet(a,b,e,ctrl,r,.81,-2.34,3.86,turn,V(.38,.003,.62),b===180?grey:pink,1.58,slide)
  sheet(a,b,e,ctrl,r+.065,.21,-2.11,3.39,turn,purple,edge,1.48,slide)
 }
 burst(192,V(.52,1.82,.18),2.57,1.25,pink,5)
 const before=[...root.children]
 updates.push(f=>{if(f>=198 && f<208)for(const m of before)if(m.u)m.visible=false})
 lens(198,208,V(.0005,.0004,.0009),()=>1)
 for(let i=0;i<14;i++){
  const a=rand()*2,b=rand()*.49
  sheet(196,198,208,V(.61,1.21,0),1.29+b,.32+rand()*.47,a-1,a+4.67,[0,.32+rand()*.17,0],V(.44,.44,.44),grey,1.36,V(.5,0,.16),1.3)
 }
 for(let i=0;i<9;i++){
   const x=1.24+i*.24
   sheet(201,206,208,V(x,.77,.18),2.09+i*.037,.52,-.1,1.87,[0,-.18,.12],V(.48,.48,.48),grey,1.26,V(.58,.025,.06))
 }
 for(const s of [-1,1]){
  sheet(203,208,229,V(1.67,.43,.06),2.36,1.01,-.12,pi+.36,[0,s*.21,s*.14],V(.41,.04,.63),edge,1.49,V(s*1.34,-.37,.12))
  sheet(203,208,226,V(1.72,.66,.09),2.41,.59,0,pi,[0,s*.24,s*.11],purple,pink,1.41,V(s*1.68,-.25,.28))
 }
 burst(209,V(3.99,.84,.15),4.56,2.3,pink,6)
 const hit=V(.83,.064,.13)
 burst(209,hit,3.22,1.18,purple,10);scatter(205,hit,188,.164,45,1.65,.84,.0046)
 ripple(206,27,hit,2,.66)
 for(let i=0;i<95;i++){
  const u=i/95,dir=V(1,0,.28).normalize(),p=hit.clone().addScaledVector(dir,7*u)
  p.z+=(rand()-.5)*.29
  const rock=new T.Mesh(new T.DodecahedronGeometry(.025+.13*rand()),new T.MeshStandardMaterial({color:0x191524,roughness:.85}))
  rock.position.copy(p);rock.rotation.set(rand()*3,rand()*3,rand()*3);root.add(rock)
  const h=rand()*.7
  fx.schedule(rock,208+u*17,360,(t,u)=>{rock.position.y=.018+Math.max(0,t*(16-t))*.014*h;rock.scale.setScalar(1-.3*u)})
 }
 const crack=fx.mesh(new T.PlaneGeometry(8,.51),`uniform float edge;
 void main(){float x=st.x;float d=abs(st.y-.5+.04*sin(x*72.)+.05*sin(x*175.));float a=(1.-smoothstep(edge,edge+.036,x))*gain;
 gl_FragColor=vec4(hue*a*(exp(-16.*d)*2.+.32*exp(-4.*d)),1.);}`,{edge:0},5)
 crack.rotation.order='YXZ';crack.rotation.set(-pi/2,-.273,0);crack.position.copy(hit).add(V(3.85,.048,1.08))
 fx.schedule(crack,206,305,(t,u,f)=>{crack.u.edge.value=ramp(t,0,19);crack.u.gain.value=1-ramp(f,268,305)})
 return fx
}
