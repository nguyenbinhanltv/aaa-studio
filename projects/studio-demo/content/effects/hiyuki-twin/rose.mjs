import * as T from 'three'
import {V,pi,tau,ramp,field} from './effects.mjs'
export function create(trace){
 const fx=field(trace,false),{root,updates,schedule,mesh,flash,curve,arc,scatter,ripple,cut,guide,light,rand}=fx
 const grip=f=>guide(f,0)
 flash(61,64,70,grip,3.54,1.59,.25,1)
 flash(298,301,305,grip,6.31,1.76,.34,1.26)
 scatter(300,grip(301),51,.12,37,.93,.77,.00082)
 const layout=[
 // contact, pivot z, radius, tilt x,z, arc start, arc end, blade-line pitch, burst x,y,z
 [87,.48,2.43,.05,-.26,-.98,3.8,-.36,-1.01,.53,2.17],
 [112,.59,2.53,.34,.43,-1.05,3.32,.39,-1.28,.44,2.21],
 [125,.65,2.31,.13,-.91,3.75,-.73,-.97,-.36,.91,1.98],
 [134,.73,2.49,-.05,.03,3.6,-1.68,-.19,-.82,.52,2.66],
 [150,.85,2.39,.36,.49,-.74,3.4,.49,-1.19,.62,2.39],
 [165,1.05,2.68,-.1,-.16,-.88,3.85,-.31,-1.06,.63,2.83],
 ]
 for(const [f,z,r,x,b,first,last,slope,px,py,pz] of layout){
    const p=V(px,py,pz),c=V(0,1.02,z)
    const a=V(Math.cos(slope),Math.sin(slope),-.16).normalize()
    arc(f-5,7,1,12,.91,c,r,first,last,[x,0,b],1.21)
    arc(f-5,8,1,10,.21,c,r-.102,first,last,[x+.041,0,b],.71)
    arc(f-3,8,1,14,.145,c,r+.06,first,last,[x,0,b+.022],.39,0,V(.59,.46,.62))
    cut(f-3,8,p,a,3.94,.46,1.12)
    flash(f-4,f,f+7,p,f===112||f===150?3.91:4.49,2.44,1.72)
    scatter(f-2,p,62,.212,26,1.51,1.43,.00195)
    for(let i=0;i<9;i++){
      const th=rand()*tau
      const v=V(Math.cos(th),Math.sin(th),rand()-.5).normalize()
      cut(f-2+rand(),3+rand()*5,p.clone().addScaledVector(v,.22),v,.39+rand()*1.09,.11+rand()*.17,1.07)
    }
 }
 const focus=V(.44,.824,.86)
 flash(170,196,204,focus,3.41,1.94,.09)
 flash(192,196,200,focus,3.38,1.09,.79,.24)
 for(let i=0;i<3;i++)arc(170+6*i,12,2,12,.24,focus,.66+i*.21,0,tau,[i*.85,.4,i*.71],.96)
 ripple(174,32,V(.08,.02,1.18),1.39,.56,V(.9,.84,.87))
 scatter(177,focus,62,.054,23,1.1,.67,.001)
 const center=V(0,.055,1.84),blast=V(-.88,.175,3.58)
 flash(205,209,217,blast,6.25,3.17,1.58)
 arc(205,7,2,13,1.16,V(0,.72,1.69),2.69,-1.94,3.14,[.23,0,.18],1.46)
 arc(207,9,3,18,.28,V(0,.85,1.74),2.82,-2.43,3.15,[.17,0,.13],.98)
 for(let i=0;i<27;i++){
   const vec=V((rand()-.43)*.88,1,rand()-.41).normalize(),h=.49+rand()*1.6
   cut(205+rand()*4,4+rand()*8,blast.clone().addScaledVector(vec,h*.49),vec,h*.55,.18+rand()*.17,1.4)
 }
 flash(206,209,217,V(.04,.85,1.45),3.3,1.84,1.3)
 scatter(206,blast,124,.21,44,1.74,1.22)
 ripple(206,37,center,2.88,.83)
 for(let i=0;i<3;i++)arc(211+4*i,10,3,32,.19,V(0,.61,1.94),1.73+i*.27,-.91,4.65,[1.22+i*.28,.4+i*.76,-.4],.26,0,V(.63,.54,.7))
 const scar=V(0,.04,1.49)
 arc(208,13,31,49,.42,scar,2.66,.61,2.97,[0,0,0],1.04)
 arc(210,14,37,39,.19,scar,2.52,.74,3.07,[0,0,0],.81)
 // Asymmetric translucent shards, hand-built planes share a single mesh.
 const geo=new T.BufferGeometry(),pos=[],colors=[],roots=[],times=[]
 for(let i=0;i<52;i++){
    const u=(i+rand())/52, theta=.64+u*2.15
    const r=2.53+rand()*.25
    const p=V(r*Math.cos(theta),.009,r*Math.sin(theta)+scar.z)
    const w=.071+rand()*.179,h=(.15+rand()**1.72*1.14)*(.63+.46*Math.sin(pi*u))
    const dir=V(Math.cos(theta),0,Math.sin(theta)), tangent=V(-dir.z,0,dir.x)
    const tip=p.clone().addScaledVector(dir,.26*h).addScaledVector(tangent,(rand()-.5)*.97*h);tip.y=h
    const start=210+Math.abs(u-.42)*19+rand()*3,end=246+rand()*19
    const points=Array.from({length:5},(_,j)=>p.clone().add(V(w*Math.sin(j*tau/5),0,w*Math.cos(j*tau/5))))
    for(let j=0;j<5;j++){
      const k=.32+rand()*.78
      for(const [idx,pt] of [points[j],points[(j+1)%5],tip].entries()){
        pos.push(...pt.toArray());roots.push(...p.toArray());times.push(start,end)
        colors.push(k*(idx===2?1.32:.93),k*(idx===2?.38:.12),k*(idx===2?1:.67))
      }
    }
    if(i%3===0)scatter(start,p,5,.051,58,2.61,1.15,.00079)
 }
 for(const [key,arr,n] of [['position',pos,3],['pigment',colors,3],['origin',roots,3],['times',times,2]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,n))
 const crystal=mesh(geo,`varying vec3 tone;void main(){gl_FragColor=vec4(tone,.98);}`,{frame:0},1,
 `uniform float frame;attribute vec3 pigment,origin;attribute vec2 times;varying vec3 tone;
 void main(){
 float k=smoothstep(times.x,times.x+7.,frame)*(1.-smoothstep(times.y,times.y+9.,frame));
 tone=pigment+vec3(.27,.06,.15)*pow(1.-k,3.);gl_Position=projectionMatrix*modelViewMatrix*vec4(mix(origin,position,k),1.);
 }`,true)
 crystal.material.depthWrite=true
 schedule(crystal,209,275,(t,u,f)=>crystal.u.frame.value=f)
 updates.push(f=>{
   const hits=layout.map(([t,,,,,,,,x,y,z])=>[t,V(x,y,z),4])
   for(const [h,p,a] of [...hits,[64,grip(f),1.4],[196,focus,2.1],[209,blast,6],[229,V(0,.43,3.99),1.5],[301,grip(f),1.7]]){
     const strength=a*Math.exp(-(((f-h)/(h===229?23:h===196?15:4))**2))
     if(strength>light.intensity){light.intensity=strength;light.position.copy(p)}
   }
 })
 return fx
}
