// P2.5 • seated farewell. All timing is in 30 Hz source frames.
import * as T from 'three'
import {expression} from './expressions.mjs'

const Q=T.Quaternion,V=T.Vector3,rad=Math.PI/180
const smooth=T.MathUtils.smoothstep
const span=(f,a,b,c,d)=>smooth(f,a,b)*(1-smooth(f,c,d))
export const voiceStart=62
export function acting(f){
  const up=span(f,37,56,107,132)
  const joy=span(f,48,66,88,119)
  const blink=span(f,30,33,34,39)+span(f,97,101,104,110)
  // Sora 16, またね。 Preserve the bilabial closure and the break before /ta/.
  const t=f-voiceStart
  const speech={
    aa:.47*span(t,2.7,4.6,5.5,7.2)+.43*span(t,8.1,9.8,11,12.8),
    ee:.44*span(t,13,15.2,17,20.8)
  }
  const weights={}
  const smile=span(f,32,57,119,156)
  for(const [id,k] of [[0,1-smile],[2,smile-.66*joy],[3,.66*joy]]){
    const pose=expression(id,{eyes:.57,lips:id===0?.28:.58,shut:blink,speech})
    for(const [name,w] of Object.entries(pose.weights))weights[name]=(weights[name]??0)+k*w
  }
  const glance=span(f,16,23,33,42)
  const sealed=span(t,.1,1.8,2.8,4)
  weights.happy_mouth*=1-sealed
  weights.relaxed_mouth=T.MathUtils.lerp(weights.relaxed_mouth,.82,sealed)
  const settle=span(f,79,85,109,141)
  weights.happy_mouth*=1-.77*settle
  weights.relaxed_mouth+=.47*settle
  return {weights,look:[-3-4*glance+7*up,1-6*glance+4*up]}
}

function turn(bone,delta){
  const parent=bone.parent.getWorldQuaternion(new Q())
  bone.quaternion.premultiply(delta.multiply(parent).premultiply(parent.clone().invert())).normalize()
}
const rotate=(bone,axis,degrees)=>turn(bone,new Q().setFromAxisAngle(axis,degrees*rad))
const Z=new V(0,0,1),Y=new V(0,1,0)
function wave(f){
  const keys=[[60,0],[68,-12],[75,19],[83,-21],[91,16],[98,-12],[108,0]]
  for(let i=1;i<keys.length;i++){
    const [a,x]=keys[i-1],[b,y]=keys[i]
    if(f<=b)return T.MathUtils.lerp(x,y,smooth(f,a,b))
  }
  return 0
}

// Seat the root and both shoe tips. Sample rotations from the source, never the previous render.
function sampler(rig,clip){
  const end=Math.round(clip.duration*60)
  const tracks=clip.tracks.map(t=>{
    const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(t.name)
    const field=rig.getObjectByName(nodeName)[propertyName],sample=t.createInterpolant()
    const fixed=/^(hips|root|upper_leg|lower_leg|toes|foot|katana_hip|cape_)/.test(nodeName)
    const first=field.clone().fromArray(sample.evaluate(0))
    const keys=!fixed && field.isQuaternion && t.times.length>2 && Array.from({length:end+1},(_,i)=>{
      const q=new Q().fromArray(sample.evaluate(i/60))
      let sum=1
      for(let k=1;k<=7;k++){
        const w=Math.exp(-k*k/12)
        const pair=new Q().fromArray(sample.evaluate((i-k)/60))
        pair.slerp(new Q().fromArray(sample.evaluate((i+k)/60)),.5)
        sum+=2*w
        q.slerp(pair,2*w/sum)
      }
      return q.normalize()
    })
    return (f,raw)=>{
      if(raw)field.fromArray(sample.evaluate(f/30))
      else if(keys){
        const t=T.MathUtils.clamp(f*2,0,end),i=Math.floor(t)
        field.copy(keys[i]).slerp(keys[Math.min(i+1,end)],t-i)
      }else field.copy(first)
    }
  })
  return (f,raw)=>{for(const sample of tracks)sample(f,raw)}
}

// Keep both edges of the long hanging sleeves outside the seat.
// Roll the free length back along the floor as each shoulder settles.
function drape(root,side,f){
  const sign=side==='L'?1:-1
  let bone=root
  for(let i=0;i<6;i++){
    const next=bone.children[0],a=bone.getWorldPosition(new V())
    const dir=next.getWorldPosition(new V()).sub(a),length=dir.length()
    const lift=side==='L'?span(f-i*1.5,51,70,97,122):0
    const sway=side==='L'?wave(f-i*1.8)/320:0
    const x=sign*([.36,.2,.065,.04,.09,.12][i]+lift*(i<2?.22:-.02)-sway)
    const z=[-.31,-.2,-.13,-.16,-.32,-.5][i]+lift*(i<2?.32:.09)
    const target=new V(x,-1,z).normalize()
    const clearance=side==='L'?.109-.011*lift+.007*span(f,105,112,120,126):.102
    const available=Math.max(0,(a.y-clearance)/length)
    const gap=Math.max(0,.24-Math.abs(available+target.y))
    const fall=Math.min(-target.y,available)-gap*gap/.96
    if(fall < -target.y){
      target.z=-Math.sqrt(Math.max(0,1-fall*fall-target.x*target.x))
      target.y=-fall
    }
    turn(bone,new Q().setFromUnitVectors(dir.normalize(),target.normalize()))
    bone=next
  }
}
export function bindGoodbye(rig,clip,axes){
  const joint=n=>rig.getObjectByName(n)
  const sample=sampler(rig,clip)
  const head=joint('head'),arm=joint('upper_armL'),elbow=joint('lower_armL'),hand=joint('handL')
  const socket=joint('katana_hipL')
  const incline=new Q().setFromEuler(new T.Euler(.62,.37,-.32,'YXZ'))
  return (f,correct=true,raw=false)=>{
    sample(f,raw)
    if(!raw){
      // At the hip the grip crosses the forearm on both passes. Rest the sheathed
      // sword against the rim of the footrest, with its tip on the stage.
      turn(socket,incline.clone())
      socket.position.copy(socket.parent.worldToLocal(new V(-.237,.3012,.395)))
      const delta=head.getWorldQuaternion(new Q()).multiply(axes.clone().invert())
      const look=new T.Euler().setFromQuaternion(delta,'YXZ')
      const target=new Q().setFromEuler(new T.Euler(
        look.x*.49-.065*span(f,38,58,91,115),look.y*.34+.093,look.z*.61,'YXZ'))
      turn(head,target.multiply(delta.invert()))
      const release=span(f,88,101,106,115)
      rotate(arm,Y,28*release+5*span(f,59,70,86,99))
      rotate(elbow,Z,.47*wave(f+.95))
      rotate(hand,Z,.68*wave(f-.65))
      rotate(hand,Y,-20*release)
      if(correct)for(const side of ['L','R'])for(const edge of ['front','back'])
        drape(joint('cape_'+edge+'_'+side+'_1'),side,f)
    }
    rig.updateMatrixWorld(true)
  }
}
