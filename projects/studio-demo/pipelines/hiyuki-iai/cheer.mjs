// P2.4. A single celebration on the original 30 Hz timeline. The katana remains in its sheath.
import * as T from 'three'
import {expression} from './expressions.mjs'
import {acting as idleFace,bindIdle,place} from './idle.mjs'
const Q=T.Quaternion,V=T.Vector3,rad=Math.PI/180
const smooth=T.MathUtils.smoothstep
const span=(f,a,b,c,d)=>smooth(f,a,b)*(1-smooth(f,c,d))
export const energy=f=>span(f,-18,4,276,309)
export function acting(f) {
  const hit=span(f,19,37,47,64)
  const joy=span(f,71,87,103,123)
  const lift=span(f,166,185,206,228)
  const release=span(f,233,248,269,288)
  const bright=.035+.93*hit+.60*joy+.965*lift+.26*release
  const shut=span(f,31,36,42,49)+span(f,114,117,118,123)
    +span(f,183,187,193,200)+span(f,252,255,257,262)
  const rest=idleFace(0)
  const active=span(f,-21,-2,285,310)
  const weights={}
  for(const [id,k] of [[2,1-bright],[3,bright]]){
    const pose=expression(id,{eyes:.64,lips:.82+.18*lift,shut})
    for(const [name,value] of Object.entries(pose.weights))weights[name]=(weights[name]??0)+k*value
  }
  for(const key of new Set([...Object.keys(rest.weights),...Object.keys(weights)]))
    weights[key]=T.MathUtils.lerp(rest.weights[key]??0,weights[key]??0,active)
  const yaw=-2-5*span(f,16,21,40,60)+6*span(f,65,71,78,91)-6*span(f,120,125,150,169)
    +5*span(f,167,173,188,199)-5*span(f,209,215,226,240)+3*release
  const pitch=4+2*hit-3*span(f,123,137,155,171)+2*lift-3*release
  return {weights,look:[yaw,pitch].map((x,i)=>T.MathUtils.lerp(rest.look[i],x,active))}
}

export function bindCheer(rig,clip,idle,axes) {
  const joint=name=>rig.getObjectByName(name)
  const rest=bindIdle(rig,idle)
  rest(0)
  const tracks=clip.tracks.map(t=>{
    const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(t.name)
    const field=joint(nodeName)[propertyName],base=field.clone(),sample=t.createInterpolant()
    const fixed=/^(hips|root|upper_leg|lower_leg|toes|foot|katana_hip)/.test(nodeName)
    const cloth=/^(hair_|ribbon_)/.test(nodeName)
    const sleeve=nodeName.startsWith('cape_')
    const first=field.clone().fromArray(sample.evaluate(0))
    // A fast upper-arm reversal propagates down the entire hanging sleeve.
    // Smooth its angular velocity before applying the arm arc or returning to rest.
    const filter=(!fixed||nodeName==='hips') && field.isQuaternion && t.times.length>2
    const keys=filter && Array.from({length:568},(_,i)=>{
      const q=new Q().fromArray(sample.evaluate(i/60))
      let total=1
      for(let delta=-8;delta<=8;delta++){
        if(delta===0)continue
        const w=Math.exp(-delta*delta/15)
        total+=w
        q.slerp(new Q().fromArray(sample.evaluate(Math.max(0,i+delta)/60)),w/total)
      }
      return q.normalize()
    })
    return (f,raw)=>{
      const time=raw||f<=275?f:283-Math.max(0,291-f)**2/32
      if(keys && !raw){
        const t=Math.max(0,time*2),i=Math.floor(t)
        field.copy(keys[i]).slerp(keys[i+1],t-i)
      }else field.fromArray(sample.evaluate(T.MathUtils.clamp(time,0,290)/30))
      if(!raw && fixed && f>283){
        const w=smooth(f,283,312)
        if(field.isQuaternion)field.slerp(keys?keys[0]:first,w)
        else field.lerp(first,w)
      }
      if(fixed||raw||!field.isQuaternion)return
      const amount=cloth?span(f,-14,10,281,316):sleeve?span(f,-17,5,278,311):energy(f)
      field.slerp(base,1-amount).normalize()
    }
  })
  function turn(bone,delta) {
    const parent=bone.parent.getWorldQuaternion(new Q())
    bone.quaternion.premultiply(delta.multiply(parent).premultiply(parent.clone().invert())).normalize()
  }
  const head=joint('head'),mesh=joint('body_00001001_1')
  const pins=[['L',322],['R',2097]]
  const footPoint=id=>mesh.getVertexPosition(id,new V()).applyMatrix4(mesh.matrixWorld)
  const soles=[[],[]],pos=mesh.geometry.attributes.position
  for(let i=0;i<pos.count;i++)if(pos.getY(i)<.06)soles[pos.getX(i)>0?0:1].push(i)
  const anchors=pins.map(()=>new V())
  for(let f=0;f<=290;f+=5){
    for(const sample of tracks)sample(f,true)
    rig.updateMatrixWorld(true)
    pins.forEach(([,i],j)=>anchors[j].addScaledVector(footPoint(i),1/59))
  }
  return (f,correct,raw)=>{
    // Hold the same wide stance on entry and recovery without sliding into Idle's narrower base.
    for(const sample of tracks)sample(f,raw)
    rig.updateMatrixWorld(true)
    if(raw)return
    const amount=energy(f)
    // Give the audience a clear view of the eyes as the two hands cross above the head.
    for(const [side,sign] of [['L',-1],['R',1]]){
      const raise=smooth(joint('hand'+side).getWorldPosition(new V()).y,.99,1.75)
      const arc=sign*raise*amount*(11+2*span(f,113,132,162,173))*rad
      turn(joint('upper_arm'+side),new Q().setFromAxisAngle(new V(0,0,1),arc))
    }
    const delta=head.getWorldQuaternion(new Q()).multiply(axes.clone().invert())
    const look=new T.Euler().setFromQuaternion(delta,'YXZ')
    const target=new Q().setFromEuler(new T.Euler(
      look.x*.54,look.y*.68-.08,look.z*.54,'YXZ'))
    turn(head,new Q().slerp(target.multiply(delta.invert()),amount))
    if(correct)pins.forEach(([s,i],j)=>{
      const offset=anchors[j].clone().sub(footPoint(i))
      let bottom=1
      for(const id of soles[j])bottom=Math.min(bottom,footPoint(id).y)
      offset.y=-bottom
      place(joint('foot'+s),offset)
    })
    rig.updateMatrixWorld(true)
  }
}
