// P2.3 isolated locomotion study. Time is in 30 Hz source frames.
// Four footfalls per body loop, six loops per facial performance.
import * as T from 'three'
import {expression} from './expressions.mjs'
import {acting as restFace,bindIdle} from './idle.mjs'
export const period=56,distance=2.48675
const smooth=T.MathUtils.smoothstep
const windowAt=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d))
const cycle=t=>((t%period)+period)%period
const rad=Math.PI/180
const V=T.Vector3,Q=T.Quaternion

export function acting(time,transition=false) {
  const t=transition?Math.max(0,time):time%(period*6)
  const side=windowAt(t,72,80,113,133)
  const soften=windowAt(t,149,164,191,214)
  const listen=windowAt(t,221,235,254,282)
  const focus=side*.56+listen*.45
  const air=windowAt(t,3,46,51,100)+.84*windowAt(t,109,155,160,206)+.93*windowAt(t,214,270,275,333)
  const shut=windowAt(t,38,40.6,41.4,46)+windowAt(t,128,130.5,131.3,136)+windowAt(t,268,270.5,271.6,276)
  const weights={}
  for(const [id,k] of [[0,1-focus-soften*.5],[1,focus],[2,soften*.5]]){
    const pose=expression(id,{eyes:id===0?.29:.84,lips:id===1?.32:.66,shut})
    for(const [key,w] of Object.entries(pose.weights)) weights[key]=(weights[key]??0)+k*w
  }
  weights.relaxed_mouth+=.041*air
  // Eyes lead the neck, then counter-rotate as the head catches up.
  const turn=-12*windowAt(t,74,89,111,134)+8*windowAt(t,226,239,253,272)
  const glance=-12*windowAt(t,71,75,109,116)+9*windowAt(t,222,226,251,257)
  const dip=windowAt(t,152,169,183,206)
  const look=[glance-.79*turn+1.6*windowAt(t,15,20,40,45),-3.3-2.2*dip+2.3*listen+side]
  const amount=transition?windowAt(t,0,12,101,112):1
  if(transition){
    const idle=restFace(0)
    for(const key of new Set([...Object.keys(idle.weights),...Object.keys(weights)]))
      weights[key]=T.MathUtils.lerp(idle.weights[key]??0,weights[key]??0,amount)
    look.forEach((x,i)=>look[i]=T.MathUtils.lerp(idle.look[i],x,amount))
  }
  return {weights,look,turn:turn*amount,air:air*amount,dip:dip*amount}
}

export const contacts=[
  // vertex, local anchor x/z in metres, ease in, planted interval, ease out
  [322,.055,.038,-6,-5,4,6],
  [2097,-.091,.679,9,10,19,21],
  [322,.036,1.295,24,25,32,34],
  [2097,-.095,1.952,36,37,47,49]
]
function turnWorld(joint,pitch,yaw) {
  const axes=joint.parent.getWorldQuaternion(new Q())
  const d=new Q().setFromEuler(new T.Euler(pitch*rad,yaw*rad,0,'YXZ'))
  joint.quaternion.premultiply(d.multiply(axes).premultiply(axes.clone().invert())).normalize()
}

// Smooth the simulated channels in circular time. The original endpoint keys for
// the ribbons differ by 26 degrees. Blend a common seam pose into both sides.
function secondary(t,rest) {
  const values=[]
  const sample=t.createInterpolant()
  const q=f=>new Q().fromArray(sample.evaluate(f/30)).normalize()
  const start=q(0),end=q(period)
  const seam=start.clone().slerp(end,.5)
  for(let f=0;f<period;f++){
    const offset=f<period/2?f:f-period
    const correction=seam.clone().multiply((offset<0?end:start).clone().invert())
    const delta=new Q().slerp(correction,1-smooth(Math.abs(offset),0,9))
    const tilt=t.name.startsWith('cape_')?.40:t.name.startsWith('hair_')?.19:.07
    values.push(q(f).premultiply(delta).slerp(rest,tilt))
  }
  const filtered=values.map((_,i)=>{
    const mean=values[cycle(i-3)].clone()
    let sum=1
    for(const [j,w] of [3,6,8,6,3,1].entries()){
      sum+=w
      mean.slerp(values[cycle(i-2+j)],w/sum)
    }
    return mean.normalize()
  })
  return f=>filtered[Math.floor(f)].clone().slerp(filtered[cycle(Math.floor(f)+1)],f%1)
}

// Smooth across the source's abnormally short first step in Z. Unwrap root travel
// before averaging pose keys so the filter cannot pull the hips back at the seam.
function periodic(track,field) {
  const sample=track.createInterpolant()
  const key=f=>field.clone().fromArray(sample.evaluate(f/30))
  const travel=field.isVector3?key(period).sub(key(0)):null
  const values=[]
  for(let i=0;i<=period;i++){
    const result=key(i)
    let sum=6
    for(const j of [-2,-1,1,2]){
      const x=i+j,next=key(cycle(x)),weight=Math.abs(j)===1?4:1
      sum+=weight
      if(travel)result.lerp(next.addScaledVector(travel,Math.floor(x/period)),weight/sum)
      else result.slerp(next,weight/sum)
    }
    values.push(result)
  }
  return f=>{
    const i=Math.floor(f)
    field.copy(values[i])
    if(travel)field.lerp(values[i+1],f-i)
    else field.slerp(values[i+1],f-i)
  }
}

export function bindWalk(rig,clip,idle) {
  const bone=n=>rig.getObjectByName(n)
  const rest=bindIdle(rig,idle)
  rest(0)
  const tracks=clip.tracks.map(track=>{
    const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(track.name)
    const field=bone(nodeName)[propertyName],base=field.clone(),sample=track.createInterpolant()
    const soft=field.isQuaternion && /^(cape_|hair_|ribbon_)/.test(nodeName) && secondary(track,base)
    const filtered=!soft && track.times.length>2 && (field.isQuaternion||propertyName==='position') && periodic(track,field)
    return (f,amount,raw,settle)=>{
      if(soft && !raw)field.copy(soft(f))
      else if(filtered && !raw)filtered(f)
      else field.fromArray(sample.evaluate(f/30))
      if(field.isQuaternion)field.normalize()
      if(soft)amount=settle
      if(amount<1)field.isQuaternion?field.slerp(base,1-amount):field.lerp(base,1-amount)
    }
  })
  const skin=bone('body_00001001_1'),hips=bone('hips'),v=new V()
  const pos=skin.geometry.attributes.position,soles=[]
  for(let i=0;i<pos.count;i++)if(pos.getY(i)<.06)soles.push(i)
  const point=i=>skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld)
  const anchor=point(322).clone()
  function shift(delta) {
    hips.position.copy(hips.parent.worldToLocal(hips.getWorldPosition(new V()).add(delta)))
    rig.updateMatrixWorld(true)
  }
  return (time,mode='movie')=>{
    const raw=mode.includes('original'),blend=mode==='blend'
    const phase=cycle(time)
    // Ease the weight transfer between heel and toe without moving the four beat times.
    const f=raw?time:phase+.30*Math.sin(phase*Math.PI/7)
    const amount=blend?T.MathUtils.smootherstep(time,-8,4)*(1-T.MathUtils.smootherstep(time,107,119)):1
    const settle=blend?windowAt(time,-2,15,108,126):1
    for(const sample of tracks)sample(f,amount,raw,settle)
    rig.position.z=0
    rig.updateMatrixWorld(true)
    const z=(raw?time:phase)*distance/period
    // Convert the walk to camera space before blending with the standing pose.
    shift(new V(0,0,-z*amount))
    if(raw)return z
    const {air,turn,dip}=acting(time,blend)
    turnWorld(bone('upperChest'),-.68*air,.15*turn)
    turnWorld(bone('neck'),1.2*dip,.35*turn)
    turnWorld(bone('head'),2.2*dip,.5*turn)
    rig.updateMatrixWorld(true)
    let travel=time*distance/period
    if(blend && time<4)travel=distance/period*Math.max(0,time+4)**2/16
    if(blend && time>107)travel=distance/period*(112-Math.max(0,117-time)**2/20)
    const delta=new V()
    for(const [i,x,target,a,b,c,d] of contacts) {
      const wrapped=i===322 && a<0 && phase>period/2
      const w=windowAt(wrapped?phase-period:phase,a,b,c,d)
      if(!w)continue
      const toe=point(i)
      delta.x=w*(x-toe.x)
      delta.z=w*(target+(wrapped?distance:0)-z-toe.z)
    }
    if(blend && (time<4 || time>107)){
      const toe=point(322)
      const step=time<4?0:distance/period*112
      delta.x=T.MathUtils.lerp(anchor.x,.055,amount)-toe.x
      delta.z=step-travel+T.MathUtils.lerp(anchor.z,.038,amount)-toe.z
    }
    let low=Infinity
    for(const i of soles)low=Math.min(low,point(i).y)
    delta.y=-low
    shift(delta)
    return travel
  }
}
