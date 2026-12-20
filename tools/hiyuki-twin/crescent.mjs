import {T,V,pi,tau,ramp,paint} from './brush.mjs'
import {sample} from './curve.mjs'
export function create(trace,variant=1){
 const violet=V(.38,.16,.81),red=V(.79,.008,.107),hot=V(1,.089,.263),blush=V(1,.48,.74),white=V(.913,.974,1)
 const fx=paint(trace,hot),{sheet,scatter,burst,cut,updates,ripple,rand,gliss,plume,pool}=fx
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
   const last=b+(c-b)*.44
   const outer=plume(a,b,last,c,p,r,w,angles,tilt,travel,V(.92,.163,.51),blush,energy*.82,.3)
   outer.material.blending=T.AdditiveBlending
   const flare=sheet(a+1,b,c-1,p,r+.039,w*.39,...angles,tilt,V(.56,.046,.35),white,energy*.48,travel,rough)
   flare.material.blending=T.AdditiveBlending
   // Crescent fronts shear away from the near-hand blade and travel all the way to the orb.
   for(let j=0;j<2;j++){
     const s=.022*j
     sheet(a+j*.49,b+j*.16,c+j*.55,p,r-.15*j,.017+.018*j,angles[0]+s,angles[1]-.07*j,
       [tilt[0]+s,tilt[1]-.025*j,tilt[2]],hot,blush,.78-.091*j,travel,.94)
   }
   pool(a,b,c,p.clone().addScaledVector(travel,.58),1.97,hot,.76)
 }
 function contact(f,size,slope,life=10){
  const p=aim(f);p.z+=.28
  const g=variant===2?slope+.48:variant===3?slope-.28:slope
  burst(f,p,size*3.47,1.63,variant===3?hot:V(.72,.038,.98),life)
  cut(f-2,life*.71,p,V(Math.cos(g),Math.sin(g),.04),size*(f===122?2.85:1.68),.119,3.2,white)
  scatter(f-2,p,50,.11,18,.94,.8)
  for(let j=0;j<[0,12,16,21][variant];j++){
    const angle=rand()*tau
    cut(f-1+rand()*1.8,rand()*6+3,p,V(Math.cos(angle),Math.sin(angle),rand()-.43),size*(.38+rand()*.54),.029+rand()*.063,1.3,j%3?hot:violet)
  }
 }
 const hip=V(-1.73,.84,.24)
 for(const [a,b] of [[15,35],[42,59],[66,94],[104,122],[124,151],[208,222]])gliss(a,b,5,.098,1.17,blush)
 pool(13,22,34,hip,1.59,violet,1.18)
 blade(21,29,44,hip,1.24,[-1.3,2.73],[.42,-.32,-.46],V(.28,.17,0))
 wave(24,35,48,V(-1.51,.826,.066),1.36,1.68,[-2.32,1.51],[.31,-.31,.32],V(1.57,.057,-.41),2.37)
 cut(34,6,V(.173,1.17,-.14),V(.77,-.67,0),1.71,.123,2.97,white)
 burst(42,V(-.031,.91,.09),3.48,2.04,hot,5)
 contact(42,.99,-.75)
 const flat=[1.41,-.216,-.07]
 blade(40,48,67,hip,1.26,[2.57,-2.95],flat,V(.07,0,.02))
 wave(41,51,66,V(-1.83,.84,.168),1.88,1.98,[-2.49,2.33],flat,V(2.09,.06,-.47),2.35)
 burst(54,V(.185,.826,.04),3.36,1.44,hot,3.3)
 contact(54,.88,-.69,5)
 pool(65,72,84,hip,1.62,violet,1.29)
 blade(70,78,96,V(-1.83,1.066,.1),1.21,[-1.66,2.44],[.17,-.11,.25],V(.17,.04,-.07))
 wave(73,80,99,V(-2.01,1.23,.02),1.61,1.24,[-1.43,2.84],[.035,.169,.117],V(2.49,.087,-.58),1.46)
 burst(80,V(-.57,1.33,.09),2.57,1.03,hot,3)
 blade(82,90,105,V(-1.81,1.13,.06),1.26,[2.67,-1.46],[.18,.28,-.04],V(.27,0,.09))
 wave(84,93,113,V(-2.39,1.17,.21),1.78,1.77,[2.96,-1.62],[.066,.205,-.116],V(2.65,-.11,-.54),2.46)
 burst(102,V(.19,1.47,.09),3.23,1.95,hot,7)
 burst(92,V(-.57,1.57,.15),2.84,1.47,hot,5)
 cut(77,34,V(-.18,.038,-.18),V(.94,.002,-.27),2.47,.158,1.86,hot)
 contact(92,1.02,-.86);contact(102,1.18,.03,8)
 pool(109,116,130,hip,1.57,violet,1.1)
 blade(114,122,143,hip,1.26,[2.48,-3.32],[1.01,0,.03],V(0,.08,0))
 wave(118,128,148,V(-1.77,1.114,.11),2.103,1.86,[-2.62,2.29],[1.38,-.29,-.14],V(2.62,-.07,-.52),1.68)
 wave(125,138,160,V(-1.85,1.012,-.081),2.41,1.54,[3.23,-1.82],[.997,-.09,-.067],V(3.91,.19,-.38),1.59)
 contact(122,.94,.03,5);contact(130,1.26,.04,5);contact(142,1.26,-.47,7)
 blade(209,220,232,V(-1.85,.743,.24),.939,[2.46,-1.77],[.38,.2,-.43],V(.09,.01,.1))
 scatter(219,V(-1.84,.04,.19),42,.063,15,1.48,.65)
 burst(220,V(-1.83,.17,.1),1.15,.72,violet,8)
 return fx
}
