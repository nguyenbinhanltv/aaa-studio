import {T,V,pi,tau,ramp,paint} from './brush.mjs'
import {sample} from './curve.mjs'
export function create(trace,variant=1){
 const violet=V(.51,.027,.97),red=V(.79,.008,.107),hot=V(1,.115,.53),blush=V(1,.51,.91),white=V(1,.86,1)
 const fx=paint(trace,hot),{sheet,scatter,burst,cut,updates,ripple,rand}=fx
 const ball=fx.orb(V(0,0,0),.38)
 const path=[[0,.27,.97],[29,.27,.97],[43,.78,.93],[55,1.23,1.03],[73,1.38,.98],[91,1.43,.94],[105,1.74,1.08],[134,1.83,1.04],[162,2.06,.98],[250,2.05,1.02]]
 const aim=f=>{const [x,y]=sample(path,f);return V(x,y,-.45)}
 updates.push(f=>{
   ball.position.copy(aim(f))
   const hit=Math.max(...[42,54,92,102,122,130,142].map(t=>Math.exp(-(((f-t)/6)**2))))
   ball.scale.setScalar(1-.86*hit)
 })
 function blade(a,b,c,p,r,angles,tilt,travel){
   sheet(a,b,c,p,r,.79,...angles,tilt,red,violet,.78,travel,.75)
   sheet(a,b,c,p,r+.045,.14,...angles,tilt,violet,blush,1.8,travel)
   ripple(a,c-a,p.clone().setY(.025),.95,.32,violet)
 }
 function wave(a,b,c,p,r,w,angles,tilt,travel,energy){
   const rough=[0,1.12,1.24,1.46][variant]
   const outer=sheet(a,b,c,p,r,w,...angles,tilt,hot,blush,energy*1.24,travel,rough)
   outer.material.blending=T.AdditiveBlending
   const flare=sheet(a+1,b,c-1,p,r+.068,w*.66,...angles,tilt,V(.52,.027,.24),white,energy*.63,travel,1.42)
   flare.material.blending=T.AdditiveBlending
   for(let j=0;j<5;j++){
     const s=.019*j
     sheet(a+j*.49,b+j*.16,c+j*.55,p,r-.14*j,.037+.037*j,angles[0]+s,angles[1]-.07*j,
       [tilt[0]+s,tilt[1]-.025*j,tilt[2]],hot,blush,.83-.093*j,travel,.94)
   }
 }
 function contact(f,size,slope,life=10){
  const p=aim(f);p.z+=.28
  const g=variant===2?slope+.48:variant===3?slope-.28:slope
  burst(f,p,size*3.44,1.78,variant===3?hot:V(.72,.038,.98),life)
  cut(f-2,life*.71,p,V(Math.cos(g),Math.sin(g),.04),size*1.53,.136,3.2,white)
  scatter(f-2,p,50,.11,18,.94,.8)
  for(let j=0;j<[0,12,16,21][variant];j++){
    const angle=rand()*tau
    cut(f-1+rand()*1.8,rand()*6+3,p,V(Math.cos(angle),Math.sin(angle),rand()-.43),size*(.38+rand()*.54),.029+rand()*.063,1.3,j%3?hot:violet)
  }
 }
 const hip=V(-1.73,.84,.24)
 blade(19,30,47,hip,1.19,[-1.3,2.73],[.64,-.42,-.49],V(.4,.14,0))
 wave(26,40,53,V(-1.72,.87,.06),1.28,1.32,[-1.82,1.97],[.53,-.43,-.48],V(2.04,.25,-.48),1.99)
 contact(42,.99,-.75)
 const flat=[.92,.14,-.04]
 blade(42,50,65,hip,1.28,[2.5,-2.9],flat,V(.19,0,.02))
 wave(44,54,66,V(-1.42,.86,.05),1.76,1.5,[-1.84,1.75],flat,V(2.11,.2,-.65),1.55)
 contact(54,.91,-.69,8)
 blade(65,76,95,V(-1.85,1.11,.1),1.24,[-1.68,2.48],[.17,-.1,.25],V(.34,.09,-.05))
 wave(71,78,101,V(-1.96,1.29,.02),1.72,1.24,[-1.36,2.39],[0,-.29,.18],V(3.38,.21,-.63),1.38)
 blade(78,91,104,V(-1.8,1.23,.06),1.31,[2.31,-1.38],[.17,.37,-.04],V(.52,0,.09))
 wave(82,92,117,V(-1.82,1.02,.2),1.76,1.69,[2.33,-1.45],[.05,.29,-.12],V(3.16,-.11,-.54),2.17)
 burst(102,V(.33,1.4,.09),3.49,2.35,hot,7)
 burst(92,V(-.36,1.62,.15),2.65,1.28,hot,6)
 cut(77,32,V(-.18,.038,-.18),V(.94,.002,-.27),2.47,.158,1.86,hot)
 contact(92,1.12,-.86);contact(102,1.32,.03,9)
 blade(112,122,143,hip,1.29,[2.45,-3.3],[1.02,0,.03],V(0,.14,0))
 wave(116,129,156,V(-1.41,.82,0),2.29,1.99,[-1.89,1.96],[.97,-.14,.04],V(2.42,.22,-.52),1.53)
 wave(125,141,158,V(-1.4,.76,0),2.6,1.48,[2.86,-1.01],[1.02,.31,-.02],V(3.07,0,-.43),1.14)
 contact(122,.91,.03,6);contact(130,1.32,.04,10);contact(142,1.43,-.47,10)
 blade(209,220,234,V(-1.9,.94,.15),1.05,[2.46,-1.77],[.33,.2,.07],V(.09,.01,.1))
 scatter(219,V(-1.84,.04,.19),42,.063,15,1.48,.65)
 burst(220,V(-1.83,.17,.1),1.15,.72,violet,8)
 return fx
}
