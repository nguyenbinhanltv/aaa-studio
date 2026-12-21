import {Vector3,Line3} from 'three'
const V=(...a)=>new Vector3(...a)
// Keep the target fixed for the entire phrase. It cannot chase a miss.
export function contact(part,trace,target,mode){
 const {hit,id,x0,z0}=part
 const offset=V(x0,0,z0)
 if(id==='D1'){
   if(mode==='miss'||Math.abs(target.x-x0)>.29||Math.abs(target.z-z0-.9)>.31)return null
   return {at:11,point:V(...trace[11].base).lerp(V(...trace[11].tip),.43).add(offset),kind:'parry'}
 }
 if(hit===null)return null
 // Evaluate four substeps across the swing, including the curved midblade.
 let best=null
 for(let t=hit-2;t<=hit+2;t+=.25){
   const a=trace[Math.floor(t)],b=trace[Math.ceil(t)]
   const interp=k=>V(...a[k]).lerp(V(...b[k]),t%1).add(offset)
   const tip=interp('tip'),base=interp('base'),mid=interp('mid')
   for(const edge of [new Line3(base.lerp(mid,.22),mid),new Line3(mid,tip)]){
     const point=edge.closestPointToPoint(V(target.x,mid.y,target.z),true,V())
     // Nearest point in the horizontal plane, bounded by the target height.
     const d=edge.delta(V()),denom=d.x*d.x+d.z*d.z
     if(denom>.000001)edge.at(Math.max(0,Math.min(1,((target.x-edge.start.x)*d.x+(target.z-edge.start.z)*d.z)/denom)),point)
     const err=Math.hypot(point.x-target.x,point.z-target.z,Math.max(0,.67-point.y,point.y-1.49))
     if(err<.17&&(!best||err<best.err))best={at:t,point,err,kind:mode==='guard'?'block':'hit'}
   }
 }
 // Mark the entering surface instead of burying the feedback inside the post.
 if(best){
   const normal=V(...trace[hit].base).add(offset).sub(target)
   normal.y=0
   best.point.addScaledVector(normal.normalize(),.165)
 }
 return best
}
