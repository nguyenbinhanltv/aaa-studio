// Isolated P2.2 acting layer on HIYUKI's original 368-frame idle. Frame units are 1/30 s.
import * as T from 'three'
import { expression } from './expressions.mjs'
export const length = 368
const smooth = T.MathUtils.smoothstep
const span = (f,a,b,c,d) => smooth(f,a,b)*(1-smooth(f,c,d))
const rad = Math.PI / 180
const V=T.Vector3, Q=T.Quaternion
const position = node => node.getWorldPosition(new V())
const rotation = node => node.getWorldQuaternion(new Q())
const setWorld = (node,q) => node.quaternion.copy(rotation(node.parent).invert().multiply(q)).normalize()

export function acting(f) {
  // Three unequal breaths. Let the gaze catch a movement, follow the step and release.
  const air=span(f,5,46,49,109)+.8*span(f,111,160,165,215)+.93*span(f,226,274,279,353)
  const notice=span(f,91,104,131,158)
  const follow=span(f,155,170,186,209)
  const ease=span(f,217,243,277,311)
  const smile=span(f,237,256,272,301)
  const down=span(f,319,335,345,364)
  const blink=span(f,54,56.6,57.6,62)+span(f,195,197.4,198.1,202.5)+span(f,305,308,309.3,314)
  const calm=1-notice-follow*.65-ease-.48*down
  const weights={}
  for (const [id,amount] of [[0,calm],[1,notice*.73+follow*.45],[7,ease*.74+down*.33],[2,smile*.26]]) {
    const pose=expression(id,{eyes:id===0?.56-.23*air:1,lips:id===0?.27:1,shut:blink})
    for(const [key,value] of Object.entries(pose.weights)) {
      if(!key.startsWith('blink')) weights[key]=(weights[key]??0)+amount*value
    }
  }
  weights.blink=blink + (1-blink)*(.06*calm+.12*ease+.19*down)
  weights.relaxed_mouth+=air*.048
  // Eyes move first. Reduce excursion as the existing head turn catches up.
  const yaw=-1.7+2.4*span(f,40,45,77,82)-9*span(f,91,95,103,126)
    +10.5*span(f,154,159,173,195)-4.5*span(f,197,201,213,233)
    +3.7*span(f,236,241,261,277)+6*span(f,287,292,301,317)-3.3*span(f,325,330,347,361)
  const lift=3.2-1.3*span(f,35,44,63,81)+5*span(f,91,96,98,111)-5.2*span(f,104,124,145,176)
    -2.6*span(f,171,180,221,233)-6.2*span(f,235,245,286,314)-4*down
  return {weights,look:[yaw,lift],air}
}

// A two-link reach correction with the original knee as pole. Preserve the heel angle.
export function place(ankle,offset) {
  const shin=ankle.parent, thigh=shin.parent
  const a=position(thigh), b=position(shin), c=position(ankle), end=rotation(ankle)
  const ab=b.clone().sub(a), bc=c.clone().sub(b)
  const u=c.clone().add(offset).sub(a)
  const d=Math.min(u.length(),ab.length()+bc.length()-1e-6)
  u.normalize()
  const x=(ab.lengthSq()-bc.lengthSq()+d*d)/(2*d)
  const pole=ab.clone().addScaledVector(u,-ab.dot(u)).normalize()
  const aim=u.clone().multiplyScalar(x).addScaledVector(pole,Math.sqrt(Math.max(0,ab.lengthSq()-x*x)))
  const swing=new Q().setFromUnitVectors(ab.normalize(),aim.normalize())
  setWorld(thigh,swing.multiply(rotation(thigh)))
  const target=u.multiplyScalar(d).add(a).sub(position(shin)).normalize()
  setWorld(shin,new Q().setFromUnitVectors(position(ankle).sub(position(shin)).normalize(),target).multiply(rotation(shin)))
  setWorld(ankle,end)
}

export function bindIdle(rig,clip) {
  const bone=n=>rig.getObjectByName(n)
  // Absolute sampling keeps reverse seeks and retries free from additive drift.
  const tracks=clip.tracks.map(t=>{
    const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(t.name)
    const field=bone(nodeName)[propertyName], sample=t.createInterpolant()
    const start=field.clone().fromArray(sample.evaluate(0))
    return (f,blend)=>{
      field.fromArray(sample.evaluate(f/30))
      if(blend) field.isQuaternion ? field.slerp(start,blend) : field.lerp(start,blend)
    }
  })
  const shoes=bone('body_00001001_1')
  function touch(side,vertex,x,z,amount) {
    if(!amount)return
    const sole=shoes.getVertexPosition(vertex,new V()).applyMatrix4(shoes.matrixWorld)
    place(bone('foot'+side),new V(x,0,z).sub(sole).multiplyScalar(amount))
  }
  return (f,correct=true,raw=false)=>{
    const blend=raw?0:1-smooth(f,0,5)+smooth(f,361,368)
    for(const sample of tracks)sample(f,blend)
    rig.updateMatrixWorld(true)
    if(raw)return
    const {air}=acting(f)
    // Slight thoracic extension with the shoulders following the breath.
    const chest=bone('upperChest')
    setWorld(chest,new Q().setFromAxisAngle(new V(1,0,0),-.95*rad*air).multiply(rotation(chest)))
    for(const side of ['L','R']){
      const joint=bone('shoulder'+side)
      setWorld(joint,new Q().setFromAxisAngle(new V(0,0,1),(side==='L'?1:-1)*rad*.85*air).multiply(rotation(joint)))
    }
    if(correct){
      // Soles on this GLB have stable forefoot vertices. Translate the pelvis only
      // in the ground plane, easing out the old anchor before changing feet.
      const left=1-smooth(f,172,175)+smooth(f,317,320)
      const right=span(f,175,178,314,317)
      const offset=new V()
      for(const [i,x,z,weight] of [[506,.044,.064,left],[2095,-.286,.022,right]]){
        if(!weight)continue
        const toe=shoes.getVertexPosition(i,new V()).applyMatrix4(shoes.matrixWorld)
        offset.x+=weight*(x-toe.x)
        offset.z+=weight*(z-toe.z)
      }
      const hips=bone('hips')
      hips.position.copy(hips.parent.worldToLocal(position(hips).add(offset)))
      rig.updateMatrixWorld(true)
      // Toe contacts on the *unloaded* foot during the two long rests. Let go before the transfer.
      touch('R',2279,-.0895,.007,1-smooth(f,96,114)+smooth(f,354,368))
      touch('L',424,-.1016,.017,span(f,201,214,257,279))
    }
    rig.updateMatrixWorld(true)
  }
}
