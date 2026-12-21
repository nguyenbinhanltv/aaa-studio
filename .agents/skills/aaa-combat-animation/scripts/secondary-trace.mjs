// Offline measurements. World metres, parent rotation XYZW, uniform sampling.
// "Relative" includes every keyed or simulated change below the attachment.
import assert from 'node:assert/strict'
import {Vector3,Quaternion} from 'three'
const valid=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(Number.isFinite)
const point=p=>new Vector3().fromArray(p)
const mm=v=>v.length()*1000
const peak=(rows,key)=>rows.reduce((a,b)=>a[key]>=b[key]?a:b)

export function traceSecondary({rows,hz,loop=false}){
  assert.ok(Number.isFinite(hz)&&hz>0&&rows.length>=3)
  const count=rows[0].joints.length
  assert.ok(count>=2)
  let last,lengths,first,lastDelta,firstDelta,maxStretchMm=0
  const steps=[]
  for(const [frame,r] of rows.entries()){
    assert.ok(valid(r.parent,4)&&Math.abs(Math.hypot(...r.parent)-1)<1e-5,'Expected unit parent quaternion')
    assert.ok(r.joints.length===count&&r.joints.every(p=>valid(p,3)),'Invalid joint data')
    const q=new Quaternion().fromArray(r.parent).normalize()
    const pts=r.joints.map(point),anchor=pts[0],tip=pts.at(-1)
    const lens=pts.slice(1).map((p,i)=>p.distanceTo(pts[i]))
    assert.ok(lens.every(l=>l>1e-9),'Collapsed link')
    lengths??=lens
    for(const [i,len] of lens.entries())maxStretchMm=Math.max(maxStretchMm,1000*Math.abs(len-lengths[i]))
    const local=tip.clone().sub(anchor).applyQuaternion(q.clone().invert())
    first??=local
    if(last){
      // Carry the previous shape with the current parent. Subtract vectors before norms.
      const transported=last.local.clone().applyQuaternion(q).add(anchor)
      const relative=tip.clone().sub(transported),carry=transported.sub(last.tip)
      const world=tip.clone().sub(last.tip)
      assert.ok(relative.clone().add(carry).distanceTo(world)<1e-7)
      lastDelta=local.clone().sub(last.local)
      firstDelta??=lastDelta
      steps.push({frame,worldMm:mm(world),carryMm:mm(carry),relativeMm:mm(relative)})
    }
    last={tip,local}
  }
  const seam=loop?{gapMm:first.distanceTo(last.local)*1000,
    velocityGapMps:firstDelta.distanceTo(lastDelta)*hz}:null
  return {hz,steps,lengthMm:lengths.reduce((a,b)=>a+b)*1000,maxStretchMm,seam,
    worldPeak:peak(steps,'worldMm'),relativePeak:peak(steps,'relativeMm')}
}

// Time of peak motion around a marked event. This is an offset, not a fitted
// spring constant. Ambiguous or edge peaks cannot establish a response delay.
export function eventOffset(trace,mark,before,after){
  assert.ok([mark,before,after].every(Number.isInteger)&&before>0&&after>0)
  const from=mark-before,to=mark+after
  assert.ok(from>=1&&to<=trace.steps.length,'Insufficient context')
  const window=trace.steps.slice(from-1,to)
  const strongest=key=>{
    const top=peak(window,key)
    const ties=window.filter(s=>Math.abs(s[key]-top[key])<=1e-8)
    const frame=ties.length===1&&top[key]>1e-8?top.frame:null
    return {frame,mm:top[key],edge:frame===from||frame===to}
  }
  const carry=strongest('carryMm'),relative=strongest('relativeMm')
  const known=carry.frame!==null&&relative.frame!==null&&!carry.edge&&!relative.edge
  return {mark,carry,relative,offsetMs:known?(relative.frame-carry.frame)*1000/trace.hz:null}
}

// First sustained quiet interval after a mark. Do not count a reversal or a
// moving carrier as settling. A null result means none was observed in range.
export function quietWindow(trace,{mark,end,holdSeconds,carryMps,relativeLengthsPerSec}){
  assert.ok(Number.isInteger(mark)&&Number.isInteger(end)&&mark>=0&&end<=trace.steps.length&&end>mark)
  assert.ok([holdSeconds,carryMps,relativeLengthsPerSec].every(v=>Number.isFinite(v)&&v>0))
  let run=0
  for(const step of trace.steps.slice(mark,end)){
    const quiet=step.carryMm*trace.hz<=carryMps*1000 &&
      step.relativeMm*trace.hz<=relativeLengthsPerSec*trace.lengthMm
    run=quiet?run+1:0
    if(run/trace.hz>=holdSeconds){
      const first=step.frame-run+1
      return {first,confirmed:step.frame,confirmedMs:1000*(step.frame-mark)/trace.hz}
    }
  }
  return null
}
