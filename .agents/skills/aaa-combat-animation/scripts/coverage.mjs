// Pure offline diagnostics. Phases are fractions of a full same-foot cycle.
import assert from 'node:assert/strict'

const phase=p=>Number.isFinite(p)&&p>=0&&p<1
// Absorb arithmetic noise at a shared phase or equal peak, not real late input.
const roundoff=16*Number.EPSILON
const median=a=>a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null

// A gate describes an authored entry point, not every sample inside a blend.
// Keep the response phase separate from the later support leg of the transfer.
export function coverage({cycleSeconds,requests,gates}){
  assert.ok(Number.isFinite(cycleSeconds)&&cycleSeconds>0)
  assert.ok(requests.length>0&&requests.every(phase))
  for(const g of gates){
    assert.ok(phase(g.entry)&&['L','R'].includes(g.support))
    assert.ok(Number.isFinite(g.transferSeconds)&&g.transferSeconds>=0)
  }
  const rows=requests.map(request=>{
    const next=support=>{
      const candidates=gates.filter(g=>support===g.support).map(g=>{
        const diff=g.entry-request
        const waitSeconds=(Math.abs(diff)<roundoff||1-Math.abs(diff)<roundoff?0:diff<0?1+diff:diff)*cycleSeconds
        return {entry:g.entry,waitSeconds,untilTransferSeconds:waitSeconds+g.transferSeconds}
      })
      return candidates.sort((a,b)=>a.waitSeconds-b.waitSeconds||a.untilTransferSeconds-b.untilTransferSeconds)[0]??null
    }
    return {request,L:next('L'),R:next('R')}
  })
  const stats=side=>{
    const waits=rows.flatMap(r=>r[side]?[r[side].waitSeconds]:[]).sort((a,b)=>a-b)
    return {available:waits.length,immediate:waits.filter(t=>t===0).length,
      medianSeconds:median(waits),maxSeconds:waits.at(-1)??null}
  }
  return {rows,L:stats('L'),R:stats('R')}
}

// Compare annotated frames with local motion. A peak is neither an impact nor a
// cue. Use disjoint windows and retain the boundary flag for manual inspection.
export function beats({fps,marks,rows,radius=2}){
  assert.ok(Number.isFinite(fps)&&fps>0&&Number.isInteger(radius)&&radius>=0)
  assert.ok(marks.length&&marks.every((f,i)=>Number.isInteger(f)&&(!i||f>marks[i-1])))
  for(const [i,r] of rows.entries()){
    assert.ok(Number.isInteger(r.frame)&&(!i||r.frame===rows[i-1].frame+1))
    for(const p of [r.tip,r.root])assert.ok(Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))
  }
  const local=r=>r.tip.map((x,j)=>x-r.root[j])
  const vector=(a,b)=>a.map((x,j)=>x-b[j])
  const samples=new Map(rows.slice(1,-1).map((row,i)=>{
    const delta=vector(local(rows[i+2]),local(rows[i]))
    return [row.frame,{frame:row.frame,delta,speed:Math.hypot(...delta)*fps/2}]
  }))
  return marks.map((frame,i)=>{
    const first=Math.max(frame-radius,i?Math.floor((marks[i-1]+frame)/2)+1:-Infinity)
    const last=Math.min(frame+radius,i+1<marks.length?Math.floor((marks[i+1]+frame)/2):Infinity)
    const region=[]
    for(let f=first;f<=last;f++){
      assert.ok(samples.has(f),'Missing context at frame '+f)
      region.push(samples.get(f))
    }
    const max=Math.max(...region.map(r=>r.speed))
    const peaks=region.filter(r=>max-r.speed<=roundoff*Math.max(1,max))
    const peak=peaks.length===1&&max>0?peaks[0].frame:null
    return {frame,intervalMs:i?(frame-marks[i-1])*1000/fps:null,delta:samples.get(frame).delta,
      peak,speed:max,boundary:peak!==null&&(peak===first||peak===last)}
  })
}
