// Run from the repository root. All outputs stay outside the Studio asset tree.
import { readFileSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {sample} from '../../projects/studio-demo/content/effects/hiyuki-twin/curve.mjs'
import {kit} from '../../projects/studio-demo/content/effects/hiyuki-combat/kit.mjs'
import {poses} from './poses.mjs'
import {mkdirSync} from 'node:fs'
const dir='work/hiyuki-combat/'
mkdirSync(dir,{recursive:true})
import { pack } from './pack.mjs'
const root = 'public/assets/hiyuki/'
const load = new GLTFLoader()
load.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new T.Texture() }))
const src = readFileSync(root + 'HIYUKI.glb')
const { scene, animations } = await load.parseAsync(Uint8Array.from(src).buffer, '')
const V = (...a) => new T.Vector3(...a),
  Q = () => new T.Quaternion(),
  rad = Math.PI / 180
const rot = (x, y, z) => Q().setFromEuler(new T.Euler(x * rad, y * rad, z * rad, 'YXZ'))
const bone = (n) => scene.getObjectByName(n),
  P = (n) => bone(n).getWorldPosition(V()),
  W = (n) => bone(n).getWorldQuaternion(Q())
const rest = {},
  local = {},
  point = {},
  bindPosition = {}
scene.traverse((o) => {
  if (o.isBone) {
    const n = o.name
    bindPosition[n] = o.position.clone()
    rest[n] = W(n)
    local[n] = o.quaternion.clone()
    point[n] = P(n)
  }
})
const set = (n, q) => bone(n).quaternion.copy(bone(n).parent.getWorldQuaternion(Q()).invert().multiply(q))
const orient = (n, q) => set(n, q.multiply(rest[n]))
const delta = (n, child, dir, base) => {
  const ref = point[child].clone().sub(point[n]).normalize().applyQuaternion(base)
  orient(n, Q().setFromUnitVectors(ref, dir.normalize()).multiply(base))
}
// Solve both segments analytically. The pole is a direction in stage space.
function ik(a, b, c, target, pole, yaw, arm = false) {
  const start = P(a),
    d = target.clone().sub(start)
  const lenA = point[a].distanceTo(point[b]),
    lenB = point[b].distanceTo(point[c])
  const l = T.MathUtils.clamp(d.length(), 0.08, lenA + lenB - 0.001)
  d.normalize()
  const x = (lenA * lenA + l * l - lenB * lenB) / (2 * l)
  const upper = d
    .clone()
    .multiplyScalar(x)
    .addScaledVector(
      pole.addScaledVector(d, -pole.dot(d)).normalize(),
      Math.sqrt(Math.max(0, lenA * lenA - x * x)),
    )
  const lower = d.multiplyScalar(l).sub(upper)
  const base = rot(0, yaw, 0)
  // The shin has its own yaw reference, independent of a deeply tucked thigh.
  delta(a, b, upper, base)
  const parent = W(a).multiply(rest[a].clone().invert())
  delta(b, c, lower, arm ? parent : base)
}
const mixer = new T.AnimationMixer(scene)
mixer.clipAction(animations.find((a) => a.name === 'ue_katana_iai')).play()
mixer.setTime(0.5)
const grip = {}
for (const n in rest) if (/^(thumb|index|middle|ring|little)_/.test(n)) grip[n] = bone(n).quaternion.clone()
mixer.stopAllAction()

const names=Object.keys(rest).filter(n=>!n.includes('CharakitEnd'))
const hips=bone('hips')
const smooth=T.MathUtils.smoothstep
const mirror=q=>new T.Quaternion(q.x,-q.y,-q.z,q.w)
const invGrip=local.katana_gripR.clone().invert()
const gripOffset=bindPosition.katana_gripR
const handOffset=gripOffset.clone().applyQuaternion(invGrip).negate()
const auxOffset=handOffset.clone().multiply(V(-1,1,1)).add(V(0,-.135,0))
const tip=V(-.00025947,.7942165,-.1604652)
const reset=()=>{for(const n of names){bone(n).position.copy(bindPosition[n]);bone(n).quaternion.copy(local[n])}}
reset()
mixer.clipAction(animations.find(a=>a.name==='idle')).play()
mixer.update(0)
const idle=Object.fromEntries(names.map(n=>[n,bone(n).quaternion.clone()]))
const idleHips=hips.position.clone()
const idleFeet={L:P('footL'),R:P('footR')}
mixer.stopAllAction()
reset()
const held=Object.keys(grip).filter(n=>n.endsWith('R'))
const trace={}, takes=[], secondaryWorld={}
const phi=(s)=> s==='R'?-1:1
const yawSpin=t=>sample([[0,0],[5,13],[10,93],[15,206],[20,325],[24,360],[52,360]],t)[0]
function foot(meta,p,f,side){
  const r=side==='R',sign=phi(side)
  const base=V(.151*sign,.15,r?.151:-.163)
  if(!p.right && !['IN','OUT'].includes(meta.id))return base
  if(!p.right)return idleFeet[side].clone().lerp(base,smooth(f,r?23:14,r?43:31))
  const [a,b,h]=r?p.right:p.left
  const progress=smooth(f,a,b)
  const arc=Math.sin(Math.PI*T.MathUtils.clamp((f-a)/(b-a),0,1))
  let pos=base.clone().add(V(meta.x*progress,arc**2*h,meta.z*progress))
  if(meta.id==='A3'&&!r){
    const back=smooth(f,13,26),stand=smooth(f,40,50)
    pos.y+=.059*Math.sin(Math.PI*back)
    pos.z-=.29*(back-stand)
  }
  if(meta.id==='S1'){
    const key=r?[[0,0],[2,0],[10,.35],[15,.35],[23,.68],[52,.68]]:[[0,0],[9,0],[19,.68],[52,.68]]
    const z=sample(key,f)[0]
    // The turn crosses from a passing step into a loaded plant.
    const angle=r?smooth(f,2,10)*125+smooth(f,15,23)*235:smooth(f,8,20)*360
    pos=base.applyQuaternion(rot(0,angle,0)).add(V(0,.12*Math.sin(Math.PI*progress)+
       (r&&f>15&&f<23?.11*Math.sin(Math.PI*(f-15)/8):0),z))
  }
  if(meta.id[0]==='J'){
    const tuck=Math.sin(Math.PI*progress)
    pos.z+=tuck*(r?.155:-.184)*(meta.id==='J1'?1:-1)
    pos.x+=sign*.084*tuck
  }
  return pos
}
function solve(meta,f){
 reset()
 const {id,n}=meta, p=poses[id]
 const draw=id==='IN'||id==='OUT'
 const t=id==='OUT'?sample([[0,70],[12,60],[24,51],[36,43],[68,16],[84,0]],f)[0]:f
 const spin=id==='S1'?yawSpin(t):0
 const spinQ=rot(0,spin,0)
 const a=foot(meta,p,t,'R'), b=foot(meta,p,t,'L')
 let [height,yaw,twist,pitch,bank,lateral,lean]=sample(p.body,t)
 let [x,y,z,el,az,edge,free,lx,ly,lz]=sample(p.sword,t)
 const mx=(id==='S1'?0:(a.x+b.x)*.5)+lateral
 let mz=(a.z+b.z)*.5+.006+lean
 if(id==='A3')mz+=.145*(smooth(t,13,26)-smooth(t,40,50))
 if(id==='S1')mz=sample([[0,0],[5,.06],[10,.195],[15,.407],[20,.564],[25,.68],[52,.68]],t)[0]+lean
 if(id[0]==='J'){
   const up=id==='J1'?12:8,land=id==='J1'?44:35
   const u=T.MathUtils.clamp((t-up)/(land-up),0,1)
   mz=meta.z*u+lean
   if(t>=up&&t<=land) height=(id==='J1'?.865:.854)-u*(id==='J1'?.027:.003)+4*u*(1-u)*(id==='J1'?.38:.25)
 }
 orient('hips',rot(pitch*.24,yaw+spin,bank*.22))
 for(const [s,v] of [['R',a],['L',b]]){
   const offset=P('upper_leg'+s).sub(P('hips'))
   const dx=mx+offset.x-v.x,dz=mz+offset.z-v.z
   const max=v.y-offset.y+Math.sqrt(Math.max(.012,.762**2-dx*dx-dz*dz))
   height=Math.min(height,max)
 }
 hips.position.copy(hips.parent.worldToLocal(V(mx,height,mz)))
 for(const [s,v] of [['R',a],['L',b]]){
   const sign=phi(s),air=Math.max(0,v.y-.15)
   let face=(s==='L'?29:-9)+spin
   if(id==='S1')face=(s==='L'?29:-9)+(s==='R'?smooth(t,2,10)*125+smooth(t,15,23)*235:smooth(t,8,20)*360)
   const knee=id==='A3'&&s==='L'?smooth(t,13,26)-smooth(t,40,50):0
   face-=knee*24
   const toe=Math.min(48,air*170)
   ik('upper_leg'+s,'lower_leg'+s,'foot'+s,v,V(sign*(.27-.22*knee),-.35*knee,1).applyQuaternion(rot(0,face,0)),face)
   orient('foot'+s,rot(toe,face,0))
   orient('toes'+s,rot(toe*.61,face,0))
 }
 for(const [j,w] of [['spine',.44],['chest',.74],['upperChest',1]])orient(j,rot(pitch*w,spin+yaw+twist*w,bank*w))
 const look=id==='S1'?yawSpin(t+2):0
 orient('neck',rot(pitch*.58,spin*.45+look*.55+(yaw+twist)*.57,bank*.6))
 orient('head',rot(pitch*.25+(height>1?7:-5),look+yaw*.26+twist*.11,bank*.26))
 for(const s of ['R','L']){
   orient('shoulder'+s,rot(pitch*.8,spin+yaw+twist-phi(s)*16,bank+phi(s)*Math.max(0,y)*80))
 }
 const rs=P('upper_armR'),ls=P('upper_armL')
 const centre=rs.clone().lerp(ls,.5)
 let sword=centre.clone().add(V(x,y,z).applyQuaternion(spinQ))
 let q=spinQ.clone().multiply(rot(90-el,az,0)).multiply(rot(0,edge,0)).multiply(rot(11.423,0,0))
 let leftGuide=ls.clone().add(V(lx,ly,lz).applyQuaternion(spinQ))
 const hipSocket=bone('katana_hipL')
 let inSheath=false
 if(draw){
   // Slide the curved blade relative to the scabbard, then clear the hip.
   const prep=smooth(t,0,16), pull=smooth(t,16,43), exit=smooth(t,43,54)
   const dock=P('katana_hipL').lerp(V(.103,.999,.241),prep)
   const base=dock.lerp(V(.273,.961,-.19),pull)
   const sq=W('katana_hipL').slerp(rot(99,171,0),prep).slerp(rot(96,156,0),pull)
   const scabbard=P('katana_hipL')
   const settle=smooth(t,43,65)
   base.lerp(scabbard,smooth(t,50,65))
   sq.slerp(W('katana_hipL'),settle)
   hipSocket.position.copy(hips.worldToLocal(base.clone()))
   set('katana_hipL',sq.clone())
   const d=pull*.78
   const rel=rot(16.1*pull,0,0)
   const drawQ=sq.clone().multiply(rel)
   const through=V(0,d,-.071*d-.18*d*d).applyQuaternion(drawQ)
   sword=base.clone().sub(through).lerp(sword,exit)
   // Clear the belt on the outside, before sweeping across the front.
   sword.z+=.145*Math.sin(Math.PI*exit)
   q=drawQ.slerp(q,exit)
   free=1-smooth(t,48,65)
   leftGuide=base.clone().add(V(.049,.112,-.065).applyQuaternion(sq))
   inSheath=t<=16
 }
 // Project both wrists onto their reach spheres while preserving the rigid grip.
 const ro=handOffset.clone().applyQuaternion(q),lo=auxOffset.clone().applyQuaternion(q)
 const project=(offset,shoulder,len,weight)=>{
   const d=sword.clone().add(offset).sub(shoulder)
   if(d.length()>len)sword.addScaledVector(d,(len/d.length()-1)*weight)
 }
 for(let i=0;i<7;i++){
   project(lo,ls,.423,1-free)
   project(ro,rs,.429,1)
 }
 const goalR=sword.clone().add(ro),goalL=sword.clone().add(lo).lerp(leftGuide,free)
 for(const [s,pos] of [['R',goalR],['L',goalL]]){
   const pole=V(phi(s)*.94,-1,-.71).applyQuaternion(rot(0,spin+yaw+twist,0))
   if(s==='L'&&!draw){
     pos.z+=.22*Math.sin(free*Math.PI)
     pole.lerp(V(-.03,-1.35,-1.17),free)
   }
   ik('upper_arm'+s,'lower_arm'+s,'hand'+s,pos,pole,spin+yaw+twist,true)
 }
 set('handR',q.clone().multiply(invGrip))
 const guideQ=W('lower_armL').multiply(rest.lower_armL.clone().invert()).multiply(rot(0,-14,-13)).multiply(rest.handL)
 set('handL',q.clone().multiply(mirror(invGrip)).slerp(guideQ,free))
 for(const n of held){
   const l=n.slice(0,-1)+'L'
   bone(n).quaternion.copy(grip[n])
   bone(l).quaternion.copy(mirror(grip[n])).slerp(local[l],free*(draw?.34:.79))
 }
 for(const j of names){
   const m=/^(hair|cape|ribbon).*_(\d)$/.exec(j)
   if(!m)continue
   const k=+m[2],cape=m[1]==='cape',side=j.includes('_L_')?1:-1
   const prior=t-Math.min(t,2*k+1)*(id==='OUT'?-1:1)
   const [oldY,oldYaw,oldTw,oldPitch]=sample(p.body,prior)
   const omega=id==='S1'?(yawSpin(t+1)-yawSpin(t-1))*.5:0
   const fade=smooth(t,0,6)*(1-smooth(t,(draw?70:n)-10,draw?70:n))
   const lag=((oldYaw+oldTw-yaw-twist)*.21-omega*.92)*fade
   const drift=fade*(1.8*Math.sin(t*.133-k*.73)+(oldY-height)*23+(pitch-oldPitch)*.14)
   if(cape){
     const anchor=P(j.replace(/_\d$/,'_1')).y
     const flare=Math.acos(T.MathUtils.clamp((anchor+.025)/1.245,.25,.998))/rad
     orient(j,rot(Math.max(11+drift,flare+2)+(k-3)*4.3+Math.abs(omega)*.56,spin+yaw*.53+lag,side*(6+.86*k)))
   }else if(k===1)orient(j,rot(6+drift+Math.abs(omega)*.52,spin+yaw*.27+lag,side*3+lag*.27))
   else bone(j).quaternion.multiply(rot((5+drift)*.16,0,-lag*.12))
 }
 if(draw&&t<16){
   const mix=1-smooth(t,0,16)
   for(const j of names)bone(j).quaternion.slerp(idle[j],mix)
   hips.position.lerp(idleHips,mix)
   hips.position.y+=.009*Math.sin(Math.PI*mix)
   hipSocket.position.lerp(bindPosition.katana_hipL,mix)
 }
 scene.updateMatrixWorld(true)
 const base=inSheath?P('katana_hipL'):P('katana_gripR')
 const quat=inSheath?W('katana_hipL'):W('katana_gripR')
 const end=tip.clone().applyQuaternion(quat).add(base)
 const propPos=bone('katana_gripR').worldToLocal(base.clone())
 const propQ=W('katana_gripR').invert().multiply(quat).multiply(rot(90,0,0))
 const head=P('head').add(V(0,.116,0))
 const line=new T.Line3(base.clone().lerp(end,.11),end)
 const err=free<.0001?P('handL').distanceTo(auxOffset.clone().applyQuaternion(quat).add(base)):0
 const row={mid:V(0,.397,-.052).applyQuaternion(quat).add(base).toArray(),knee:P('lower_legL').toArray(),base:base.toArray(),tip:end.toArray(),hip:P('hips').toArray(),feet:[P('footR').toArray(),P('footL').toArray()],
   grip:err,skull:head.distanceTo(line.closestPointToPoint(head,true,V())),free}
 const frame={}
 for(const j of names)frame[j+'.rotation']=bone(j).quaternion.clone().normalize()
 for(const j of names.filter(n=>/^(hair|cape|ribbon).*_1$/.test(n))){
   const world=W(j),parent=bone(j).parent.getWorldQuaternion(Q())
   if(f===0)secondaryWorld[j]=[]
   secondaryWorld[j].push({world,parent})
 }
 frame['hips.translation']=hips.position.clone()
 frame['katana_hipL.translation']=hipSocket.position.clone()
 frame['katana.translation']=propPos
 frame['katana.rotation']=propQ
 return {row,frame}
}
for(const meta of Object.values(kit)){
 const tracks=new Map(),rows=trace[meta.id]=[]
 for(let f=0;f<=meta.n;f++){
   const {row,frame}=solve(meta,f)
   for(const [key,v] of Object.entries(frame)){
     if(!tracks.has(key))tracks.set(key,[])
     const vs=tracks.get(key)
     if(v.isQuaternion&&vs.length&&vs.at(-1).dot(v)<0)v.set(-v.x,-v.y,-v.z,-v.w)
     vs.push(v)
   }
   rows.push(row)
 }
 // Release to a single local wrist pose. Blending a moving wrist against its
 // antipode independently per sample can invert the hand during release.
 if(['A3','C1','J2'].includes(meta.id)){
   const hand=tracks.get('handL.rotation'),a=rows.findIndex(r=>r.free>0)-1
   const b=rows.findLastIndex(r=>r.free>0)+1
   const open=local.handL.clone().multiply(rot(-10,-5,-11))
   for(let i=a+1;i<b;i++){
     const from=i<(a+b)/2?a:b
     hand[i].copy(hand[from]).slerp(open,rows[i].free)
   }
 }
 for(const [key,values] of tracks){
   const samples=secondaryWorld[key.split('.')[0]]
   if(!samples)continue
   for(let f=0;f<samples.length;f++)values[f]=samples[f].world
   for(let pass=0;pass<5;pass++){
     const src=values.slice()
     for(let f=1;f<values.length-1;f++)
       values[f]=src[f].clone().slerp(src[f-1].clone().slerp(src[f+1],.5),.48)
   }
   for(let f=0;f<samples.length;f++)values[f]=samples[f].parent.invert().multiply(values[f])
 }
 for(const [key,values] of tracks){
   if(!key.endsWith('.rotation'))continue
   for(let i=1;i<values.length;i++)if(values[i].dot(values[i-1])<0){
     const q=values[i];q.set(-q.x,-q.y,-q.z,-q.w)
   }
 }
 takes.push({meta,tracks})
}
pack(src,takes,root,dir)
writeFileSync(dir+'trace.json',JSON.stringify(trace))
writeFileSync(dir+'moves.json',JSON.stringify(kit,null,2))
