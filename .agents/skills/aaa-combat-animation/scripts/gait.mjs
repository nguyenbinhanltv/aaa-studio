// One continuous take, metres, Y up. Supply unwrapped travel only for in-place samples.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const vector = v=>Array.isArray(v) && v.length===3 && v.every(Number.isFinite)
const quantile = (values,p)=>values.length ? values[Math.ceil(values.length*p)-1] : null

export function auditGait(rows,{enter=.0005,leave=.001}={}) {
  assert.ok(rows.length>=2 && Number.isFinite(enter) && enter>=0 && leave>=enter && Number.isFinite(leave))
  const inPlace = rows[0].travel!==undefined
  const floor = {minMm:Infinity,maxMm:-Infinity,flight:[],double:[]}
  const feet = ['L','R'].map(side=>{
    let last = null, down = false, expected = 0, observed = 0, missed = 0
    const speeds = [], spans = [], samples = []
    for (const [i,r] of rows.entries()) {
      assert.ok(Number.isFinite(r.t) && (!i || r.t>rows[i-1].t),'non-monotonic clock')
      assert.ok(inPlace?vector(r.travel):r.travel===undefined,'travel mode changed')
      const foot = r[side]
      assert.ok(foot && Number.isFinite(foot.low),'missing sole height')
      down = foot.low <= (down?leave:enter)
      samples.push(down)
      if (down) observed++
      if (foot.pin==null) { last=null; continue }
      assert.ok(typeof foot.pin==='string' && foot.pin && vector(foot.point),'invalid contact')
      expected++
      if (!down) missed++
      const x = foot.point[0]+(r.travel?.[0]??0), z = foot.point[2]+(r.travel?.[2]??0)
      if (last?.pin!==foot.pin) {
        last={pin:foot.pin,x,z,px:x,pz:z}
        spans.push({pin:foot.pin,start:i,end:i,driftMm:null,pathMm:null,peak:null})
      } else {
        const span = spans.at(-1)
        const length = Math.hypot(x-last.px,z-last.pz)
        speeds.push(length/(r.t-rows[i-1].t))
        const drift = 1000*Math.hypot(x-last.x,z-last.z)
        if (span.driftMm===null || drift>span.driftMm) {span.driftMm=drift;span.peak=i}
        span.pathMm=(span.pathMm??0)+1000*length
        span.end=i
        last.px=x; last.pz=z
      }
    }
    speeds.sort((a,b)=>a-b)
    return {side,expected,observed,missed,spans,samples,p50:quantile(speeds,.5),p95:quantile(speeds,.95)}
  })
  for (const [i,r] of rows.entries()) {
    const y = Math.min(r.L.low,r.R.low)*1000
    if (y<floor.minMm) {floor.minMm=y;floor.minAt=i}
    if (y>floor.maxMm) {floor.maxMm=y;floor.maxAt=i}
    const count = Number(feet[0].samples[i])+Number(feet[1].samples[i])
    if (count===1) continue
    const ranges = count===2?floor.double:floor.flight
    if (ranges.at(-1)?.[1]===i-1) ranges.at(-1)[1]=i
    else ranges.push([i,i])
  }
  return {count:rows.length,inPlace,floor,feet:feet.map(({samples,...stats})=>stats)}
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {rows,options} = JSON.parse(readFileSync(process.argv[2],'utf8'))
  console.log(JSON.stringify(auditGait(rows,options),null,2))
}
