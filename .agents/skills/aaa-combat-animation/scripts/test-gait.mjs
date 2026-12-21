import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {auditGait} from './gait.mjs'
import {readReference} from './gait-reference.mjs'

const take = Array.from({length:8},(_,i)=>({
  t:i/10, travel:[0,0,i/10],
  L:{low:0,pin:i<4?'heel':'ball',point:[i<4?0:.03,0,-i/10]},
  R:{low:i<2?0:.02}
}))
const r = auditGait(take)
assert.deepEqual(r.floor.double,[[0,1]])
assert.deepEqual(r.feet[0].spans.map(s=>s.driftMm),[0,0])
assert.equal(r.feet[0].p95,0)
assert.equal(r.feet[1].p95,null)
const stationary=take.map(({travel,...row})=>({...row,L:{...row.L,point:[0,0,0]}}))
assert.equal(auditGait(stationary).feet[0].p95,0)
take[2].L.point[0]=.01
take[3].L.low=.005
take[4].L.low=.0008
take[6].L.pin=null
take[7].L.low=-.002
const a = auditGait(take)
assert.deepEqual(a.floor.flight,[[3,4]])
assert.equal(a.floor.minMm,-2)
assert.equal(a.feet[0].missed,2)
assert.equal(a.feet[0].spans[0].driftMm,10)
assert.equal(a.feet[0].spans[0].pathMm,20)
assert.equal(a.feet[0].spans.at(-1).driftMm,null)
assert.throws(()=>auditGait([take[0],take[0]]))
assert.throws(()=>auditGait([take[0],stationary[1]]))
assert.throws(()=>auditGait([{...take[0],L:{low:NaN}},take[1]]))

// Optional local upstream sample. Never fetch data from tests.
if (process.argv[2]) {
  for (const name of ['walk','run','mix']) {
    const read=ext=>readFileSync(join(process.argv[2],name+'.'+ext),'utf8')
    const bvh=read('bvh'), csv=read('csv')
    readReference(name,bvh,csv)
    assert.throws(()=>readReference(name,bvh,csv.trim().split('\n').slice(0,-1).join('\n')))
    for (const mutate of [
      v=>[...v.slice(0,6),v[6]*100,v[7]*100],
      v=>[...v.slice(0,4),v[5],v[4],v[7],v[6]],
      v=>[...v.slice(0,6),0,0]
    ]){
      const bad=csv.trim().split('\n').map((line,i)=>i?mutate(line.split(',')).join(','):line).join('\n')
      assert.throws(()=>readReference(name,bvh,bad))
    }
  }
}
console.log('PASS contact changes, stationary, belt, seam, missing support, flight, drift and invalid inputs')
