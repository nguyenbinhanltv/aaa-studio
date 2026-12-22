// Offline HIYUKI study. A 28-frame left-to-left phase in the 30 Hz walk
// becomes a 0.70 s jog. All units in metres, source frames and degrees.
import {Vector3, Quaternion, MathUtils, Euler} from 'three'
import {twoLink} from '../../../../.agents/skills/aaa-combat-animation/scripts/motion-kit.mjs'
import {period,distance} from './walk.mjs'

const V=Vector3, Q=Quaternion, tau=2*Math.PI, rad=Math.PI/180
const smooth=MathUtils.smoothstep
const stride=1.58
const mod=(x,n)=>x-n*Math.floor(x/n)
const rot=(x,y=0,z=0)=>new Q().setFromEuler(new Euler(x*rad,y*rad,z*rad,'YXZ'))
const pos=o=>o.getWorldPosition(new V())
const quat=o=>o.getWorldQuaternion(new Q())
const orient=(o,q)=>o.quaternion.copy(quat(o.parent).invert().multiply(q)).normalize()
function aim(a,b,direction){
  const delta=new Q().setFromUnitVectors(pos(b).sub(pos(a)).normalize(),direction.normalize())
  orient(a,delta.multiply(quat(a)))
}

// Integrate a linear cadence ramp, preserving the time and distance of both tails.
function ramp(t,w) {
  return t<=-w?0:t>=w?t:(t+w)**2/(4*w)
}
export const mixSeconds=2*period/30+4*.7
export function clock(t,mode) {
  if(mode==='walk')return {f:t*30,travel:t*30*distance/period,upper:0,lower:0}
  if(mode==='jog')return {f:t*40,travel:t*stride/.7,upper:1,lower:1}
  const a=period/30, b=a+4*.7
  const fast=ramp(t-a,.18)-ramp(t-b,.18)
  const f=t*30+fast*10
  const travel=t*30*distance/period+fast*(stride/.7-30*distance/period)
  return {f,travel,transition:true,upper:smooth(f,42,59)*(1-smooth(f,154,171)),
    lower:smooth(f,53,59)*(1-smooth(f,165,171))}
}

// C1 cubic Hermite with explicit tangents, including identical take-off/arrival speed.
function curve(p,keys){
  const j=keys.findIndex(k=>k[0]>=p)
  if(j===0)return keys[0][1]
  const [a,x,u=0]=keys[j-1], [b,y,v=0]=keys[j]
  const t=(p-a)/(b-a)
  return x+(y-x)*t*t*(3-2*t)+(b-a)*t*(1-t)*((1-t)*u-t*v)
}
const pitch=[[0,0],[.13,0],[.35,32,210],[.54,74],[.68,62,-185],[.89,-5],[1,0]]
const swing=[[0,.281,-stride],[.35,.281-.35*stride,-stride],[.46,-.399],[.68,-.04,2.7],[.89,.361],[1,.281,-stride]]
const lift=[[0,0],[.35,0],[.56,.155],[.74,.086,-.48],[.91,.036,-.45],[1,0]]

export function bindJog(scene,sole,vertex) {
  const bone=n=>scene.getObjectByName(n)
  const hips=bone('hips')
  const legs=['L','R'].map((s,i)=>{
    const a=bone('upper_leg'+s), b=bone('lower_leg'+s), c=bone('foot'+s), d=bone('toes'+s)
    return {s,i,a,b,c,d,sign:i?-1:1,pin:i?2097:322,
      thigh:pos(a).distanceTo(pos(b)),shin:pos(b).distanceTo(pos(c)),
      foot:quat(c),toe:quat(d)}
  })
  const hipRest=quat(hips)
  const mid=()=>pos(legs[0].a).lerp(pos(legs[1].a),.5)
  const shift=delta=>hips.position.copy(hips.parent.worldToLocal(pos(hips).add(delta)))
  function solve(leg,p) {
    const {i,a,b,c,d,foot,toe,sign,thigh,shin,pin}=leg
    const angle=curve(p,pitch)
    const yaw=sign*4
    const shoe=rot(angle,yaw).multiply(foot)
    const tip=rot(angle-Math.max(0,angle)*.86*(1-smooth(p,.35,.5)),yaw).multiply(toe)
    const target=new V(sign*.064,curve(p,lift),curve(p,swing))
    const origin=pos(a)
    const pole=origin.clone().add(new V(sign*.08,0,1))
    let residual=0
    for(let k=0;k<3;k++){
      orient(c,shoe)
      orient(d,tip)
      c.updateMatrixWorld(true)
      if(k===2)break
      const contact=vertex(pin)
      contact.y=sole(i)
      const goal=pos(c).add(target).sub(contact)
      const ik=twoLink(origin.toArray(),goal.toArray(),pole.toArray(),thigh,shin)
      residual=ik.residual
      aim(a,b,new V().fromArray(ik.joint).sub(origin))
      aim(b,c,new V().fromArray(ik.end).sub(pos(b)))
    }
    return residual
  }
  return function jog(state){
    const {f,upper,lower}=state
    const phase=mod(f+4.2,28)/28
    const half=phase%.5
    let residual=0
    if(lower>0){
      const base=pos(hips), original=hips.quaternion.clone()
      const rotations=legs.flatMap(({a,b,c,d})=>[a,b,c,d]).map(o=>[o,o.quaternion.clone()])
      orient(hips,rot(1,-6*Math.cos(tau*phase),2.8*Math.sin(tau*phase)).multiply(hipRest))
      const height=.839-.031*Math.cos(2*tau*(half-.16))
      shift(new V(.012*Math.sin(tau*phase),height,0).sub(mid()))
      for(const leg of legs) residual=Math.max(residual,solve(leg,(phase+.5*leg.i)%1))
      if(lower<1){
        const end=pos(hips)
        shift(base.lerp(end,lower).sub(end))
        hips.quaternion.slerp(original,1-lower)
        for(const [o,q] of rotations)o.quaternion.slerp(q,1-lower)
      }
    }
    if(upper>0){
      const twist=Math.cos(tau*phase-.2)
      for(const [n,x,y] of [['spine',2,1],['chest',2,1],['upperChest',2.5,2],['neck',-3,-1],['head',-2,-2]]){
        const o=bone(n)
        orient(o,rot(x*upper,y*twist*upper).multiply(quat(o)))
      }
      for(const {s,sign} of legs){
        const arm=bone('upper_arm'+s),elbow=bone('lower_arm'+s),hand=bone('hand'+s)
        const cape=['back','front'].map(key=>bone('cape_'+key+'_'+s+'_1')).map(o=>[o,quat(o)])
        const back=sign*Math.cos(tau*phase-.16)
        const ax=(16+30*back)*rad, bx=ax-(87-8*back)*rad
        const a=arm.quaternion.clone(),b=elbow.quaternion.clone()
        aim(arm,elbow,new V(sign*(.38+.06*back),-Math.cos(ax),-Math.sin(ax)))
        aim(elbow,hand,new V(sign*(.035+.17*back),-Math.cos(bx),-Math.sin(bx)))
        arm.quaternion.slerp(a,1-upper)
        elbow.quaternion.slerp(b,1-upper)
        // Preserve the drape while the sleeve attachment follows the upper arm.
        for(const [o,q] of cape)orient(o,rot(7*upper).multiply(q))
      }
    }
    scene.updateMatrixWorld(true)
    // At the two handoffs both source actions support the left foot.
    const change=f<112?56:168
    const local=f-change
    if(Math.abs(local)<8 && state.transition) {
      const pin=vertex(322)
      const z=change===56?distance:distance+4*stride
      const delta=new V(.055-pin.x,0,z+.038-state.travel-pin.z)
      delta.multiplyScalar(smooth(local,-6,-4.9)*(1-smooth(local,5.9,7.8)))
      if(lower>0 && lower<1)delta.y=-Math.min(sole(0),sole(1))
      shift(delta)
      scene.updateMatrixWorld(true)
    }
    return residual
  }
}
