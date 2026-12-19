// New gestures on the approved Idle C anchor. Seconds, metres, Y up.
import * as T from 'three'
import {bindIdle,acting as idleFace} from './idle.mjs'
import {expression} from './expressions.mjs'
const {smoothstep:s,lerp}=T.MathUtils
const Q=T.Quaternion,V=T.Vector3,deg=Math.PI/180
const pos=b=>b.getWorldPosition(new V())
const rot=b=>b.getWorldQuaternion(new Q())
const aim=(b,q)=>b.quaternion.copy(rot(b.parent).invert().multiply(q)).normalize()
const turn=(x=0,y=0,z=0)=>new Q().setFromEuler(new T.Euler(x*deg,y*deg,z*deg,'YXZ'))
const pulse=(t,a,b,c,d)=>s(t,a,b)*(1-s(t,c,d))
const arc=x=>4*x*(1-x)

export const beats={
  greet:[144,'Chào đón'],idle_saya:[288,'Chạm vỏ kiếm'],listen:[120,'Lắng nghe'],
  ready:[96,'Vào thế'],guard_idle:[192,'Thế thủ'],evade_side:[54,'Né ngang'],
  hit_light:[51,'Trúng đòn nhẹ'],victory:[216,'An tâm']
}
export function phase(name,t){
  const g=name==='greet'?pulse(t,.04,.42,1.52,2.4):0
  const l=name==='listen'?pulse(t,.03,.32,1.4,2):0
  const touch=name==='idle_saya'?pulse(t,.43,1.1,3.36,4.34):0
  const far=name==='idle_saya'?pulse(t,1.68,2.63,3.43,4.55):0
  const r=name==='ready',v=name==='victory',e=name==='evade_side',h=name==='hit_light'
  const guard=r?s(t,0,1.33):v?1-s(t,.48,2.31):e||h||name==='guard_idle'?1:0
  const grip=r?s(t,.08,.66):v?1-s(t,.42,1.11):guard
  const sweep=v?pulse(t,0,.42,.7,1.28):0
  const relief=v?pulse(t,.6,1.36,2.62,3.6):0
  const recoil=h?pulse(t,0,.118,.15,.69):0
  const dash=e?pulse(t,.01,.22,.42,.85):0
  const air=name==='guard_idle'?Math.sin(Math.PI*t/3.2)**2:0
  const bow=name==='greet'?pulse(t,.2,.53,.61,1.1):0
  const nod=name==='listen'?pulse(t,.88,1.08,1.115,1.41):0
  return {g,l,touch,far,guard,grip,sweep,relief,recoil,dash,air,bow,nod}
}

export function face(name,t){
  const {g,l,touch,far,guard,sweep,relief,recoil,dash,bow,nod}=phase(name,t)
  const a=name==='greet'?pulse(t,0,.18,.32,.86):0
  const alert=name==='ready'?s(t,0,.32):guard
  const shut=(name==='greet'?pulse(t,.3,.39,.44,.56):0)
    +(name==='listen'?pulse(t,.91,1,1.04,1.15):0)
    +(name==='idle_saya'?pulse(t,1.35,1.43,1.47,1.6)+pulse(t,3.84,3.93,3.97,4.12):0)
    +(name==='guard_idle'?pulse(t,2.43,2.52,2.54,2.63):0)
    +(name==='victory'?pulse(t,.86,.99,1.12,1.28):0)
  const rest=idleFace(0),weights={...rest.weights}
  const poses=[[1,a+.83*l+.82*far],[2,.94*g*(1-a)],[4,alert],[5,dash],[6,recoil],[7,relief]]
  for(const [id,k] of poses)if(k){
    const pose=expression(id,{eyes:.81,lips:id===6?.86:.67})
    for(const key of new Set([...Object.keys(weights),...Object.keys(pose.weights)]))
      weights[key]=lerp(weights[key]??0,pose.weights[key]??0,k)
  }
  for(const key in weights)if(key.endsWith('_eye'))weights[key]*=1-shut
  weights.blink=lerp(weights.blink??0,1,shut)
  const glance=name==='listen'?pulse(t,0,.085,.24,.47)*9:0
  return {weights,look:[rest.look[0]+glance+3*l-5*touch+9*far+4*alert-11*sweep+6*dash,
    rest.look[1]+3*a+3*l+4*nod+3*bow-6*touch+7*far+4*alert-6*recoil-4*relief]}
}

export function speak(pose,cue,t){
  if(!cue)return pose
  const map={a:'aa',i:'ih',u:'ou',e:'ee',o:'oh'}
  const x=t-cue.start,channels={}
  let total=0
  for(const [v,a,b] of cue.vowels){
    const w=pulse(x,a-.048,a+.024,b-.024,b+.042)
    const key=map[v]
    channels[key]=(channels[key]??0)+w
    total+=w
  }
  for(const key in pose.weights)if(key.endsWith('_mouth'))pose.weights[key]*=1-.92*Math.min(1,total)
  for(const k in channels)pose.weights[k]=channels[k]/Math.max(1,total)*(k==='aa'?.46:k==='ih'?.37:.43)
  return pose
}

// Solve the two segments with a persistent bend plane. Keep the shoe or hand orientation independent.
function solve(end,target,pole,orientation){
  const b=end.parent,a=b.parent,origin=pos(a)
  const ab=pos(b).sub(origin),bc=pos(end).sub(pos(b))
  const u=target.clone().sub(origin)
  const d=Math.min(u.length(),ab.length()+bc.length()-1e-6)
  u.normalize()
  const k=(ab.lengthSq()-bc.lengthSq()+d*d)/(2*d)
  pole.addScaledVector(u,-pole.dot(u)).normalize()
  const dir=u.clone().multiplyScalar(k).addScaledVector(pole,Math.sqrt(Math.max(0,ab.lengthSq()-k*k)))
  aim(a,new Q().setFromUnitVectors(ab.normalize(),dir.normalize()).multiply(rot(a)))
  const to=u.multiplyScalar(d).add(origin).sub(pos(b)).normalize()
  aim(b,new Q().setFromUnitVectors(pos(end).sub(pos(b)).normalize(),to).multiply(rot(b)))
  aim(end,orientation)
}

export function bindPerformance(rig,animations){
  const joint=n=>rig.getObjectByName(n)
  const idle=bindIdle(rig,animations.find(c=>c.name==='idle'))
  idle(0)
  const base=new Map()
  rig.traverse(b=>{if(b.isBone)base.set(b.name,{p:pos(b),r:rot(b)})})
  const P=n=>base.get(n).p.clone(),R=n=>base.get(n).r.clone()
  const reset=animations.find(c=>c.name==='idle').tracks.map(t=>{
    const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(t.name)
    const field=joint(nodeName)[propertyName],saved=field.clone()
    return ()=>field.copy(saved)
  })
  const fingers=animations.find(c=>c.name==='ue_katana_iai').tracks.filter(t=>
    /^(index|middle|ring|little|thumb).*R\.quaternion$/.test(t.name)).map(t=>
      [joint(t.name.split('.')[0]),new Q().fromArray(t.createInterpolant().evaluate(4.25))])
  return (name,t)=>{
    for(const restore of reset)restore()
    const {g,l,touch,far,guard,grip,sweep,relief,recoil,dash,air,bow,nod}=phase(name,t)
    const r=name==='ready',v=name==='victory',e=name==='evade_side'
    const brace=name==='guard_idle'?pulse(t,.81,1.68,1.95,3.09):0
    const advance=e?.354*s(t,.128,.64):0
    const lean=e?-.038*pulse(t,0,.105,.13,.32)+.038*pulse(t,.32,.48,.55,.85):0
    const breath=name==='idle_saya'?pulse(t,0,1.27,1.75,4.68):0
    const sink=e?.055*pulse(t,0,.118,.17,.33)+.045*pulse(t,.3,.48,.52,.88):0
    const load=r?s(t,0,.73):guard
    const move=new V(advance+lean-.021*guard-.018*brace-.028*recoil+.012*l,
      -.084*load-sink-.034*recoil+.007*air-.014*brace-.006*bow,.022*guard-.034*recoil)
    const hips=joint('hips')
    hips.position.copy(hips.parent.worldToLocal(P('hips').add(move)))
    const twist=guard*17+3*brace-11*recoil+6*dash
    aim(hips,turn(0,twist).multiply(R('hips')))
    for(const side of ['L','R']){
      const sign=side==='L'?1:-1,n='foot'+side,leg=joint('upper_leg'+side)
      const step=r?(sign>0?s(t,.53,1.04):s(t,.14,.53)):
        v?(sign>0?1-s(t,.78,1.35):1-s(t,1.43,1.98)):guard
      const push=e?(sign>0?s(t,.1,.405):s(t,.34,.726)):0
      const target=P(n).add(new V(sign*.102*step+.354*push,.061*arc(step)+.076*arc(push),-sign*.098*step))
      const pole=P('lower_leg'+side).sub(P(leg.name)).normalize()
      pole.lerp(new V(sign*.26,0,1),Math.min(1,load*1.8))
      solve(joint(n),target,pole,R(n))
    }
    const pitch=6*bow+2*nod+8*guard-12*recoil+7*dash-1.8*breath+2*relief-2*air
    const yaw=twist+9*grip+6*l+4*far-5*sweep-6*recoil
    const roll=-5*l-9*recoil-7*dash+2*g
    for(const [n,k] of [['spine',.26],['chest',.61],['upperChest',1]])
      aim(joint(n),turn(pitch*k,lerp(twist,yaw,k),roll*k).multiply(R(n)))
    const hx=9*bow-5*g-3*l+8*nod+9*touch-15*far+1*guard-12*recoil+3*relief-5*air
    const hy=14*l-11*touch+27*far-7*guard-14*sweep-13*recoil+7*dash
    const hz=-12*l-4*g+3*far-8*recoil-6*dash+3*relief
    aim(joint('neck'),turn((hx+pitch)/2,(hy+yaw)/2,(hz+roll)/2).multiply(R('neck')))
    aim(joint('head'),turn(hx,hy,hz).multiply(R('head')))
    const socket=joint('katana_hipL')
    socket.position.copy(socket.parent.worldToLocal(P(socket.name).add(move).add(new V(-.046*grip,.019*grip,-.026*grip))))
    aim(socket,turn(0,-29*grip).multiply(R(socket.name)))
    const grasp=Math.max(touch,grip)
    for(const side of ['L','R']){
      const left=side==='L',sign=left?1:-1,weight=left?grasp:grip
      const wrist=joint('hand'+side),arm=joint('upper_arm'+side)
      const wristRot=R(wrist.name)
      const origin=P(arm.name),w=P(wrist.name).add(pos(arm).sub(origin))
      w.x+=sign*(.012*breath+.021*bow+.012*relief+.018*l+.053*arc(weight))
      w.y+=.016*bow+.009*l+.006*breath
      w.z+=.027*bow+.01*nod+.013*g+(left?.015:.091)*arc(weight)
      const pole=P('lower_arm'+side).sub(origin).normalize()
      let goal
      if(left){
        goal=socket.localToWorld(new V(0,.116,0)).add(new V(.049,.093,-.026))
        wristRot.slerp(turn(2,0,-17).multiply(R(wrist.name)),weight)
      }else{
        const gripBone=joint('katana_gripR')
        const hold=rot(socket).multiply(turn(0,-43,0)).multiply(gripBone.quaternion.clone().invert())
        goal=socket.localToWorld(new V(0,-.116,0)).sub(gripBone.position.clone().applyQuaternion(hold))
        wristRot.slerp(hold,weight)
        for(const [finger,q] of fingers)finger.quaternion.slerp(q,weight)
      }
      pole.lerp(new V(sign*.85,-.78,-.4),weight)
      solve(wrist,w.lerp(goal,weight),pole,wristRot)
      // Counter the arm rotation so gravity still leads the long panels down.
      const after=phase(name,Math.max(0,t-.11))
      for(const edge of ['front','back']){
        const root=joint('cape_'+edge+'_'+side+'_1')
        const trail=phase(name,Math.max(0,t-.22))
        const swing=3*(recoil-after.recoil)+4*(after.dash-trail.dash)
        const spread=4*weight+3*guard+3*after.dash*(1-s(t,.55,.9))+1.3*breath
        aim(root,turn(3*bow+12*guard+3*recoil+6*after.dash*(1-s(t,.55,.9)),0,-sign*spread+swing*(1-s(t,.55,.9))).multiply(R(root.name)))
      }
    }
    const lag=phase(name,Math.max(0,t-.16))
    for(const part of ['C','R','L']){
      const n='hair_ponytail_'+part+'_1'
      aim(joint(n),turn(.5*pitch+6*(bow-lag.bow),hy*.44,4*(nod-lag.nod)+12*(dash-lag.dash)*(1-s(t,.55,.9))).multiply(R(n)))
    }
    rig.updateMatrixWorld(true)
  }
}
