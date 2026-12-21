import assert from 'node:assert/strict'
import {coverage,beats} from './coverage.mjs'

const requests=[0,.25,.5,.75]
const gate={entry:.25,support:'L',transferSeconds:.1}
const run=gates=>coverage({cycleSeconds:2,requests,gates})
const left=run([gate])
assert.deepEqual(left.L,{available:4,immediate:1,medianSeconds:.75,maxSeconds:1.5})
assert.equal(left.R.available,0)
assert.equal(left.R.medianSeconds,null)
assert.equal(left.rows[2].L.untilTransferSeconds,1.6)
assert.equal(left.rows[0].R,null)
const both=run([gate,{...gate,entry:.75},{...gate,support:'R',entry:0}])
assert.equal(both.L.maxSeconds,.5)
assert.equal(both.R.immediate,1)
assert.equal(run([]).L.maxSeconds,null)
const close=coverage({cycleSeconds:.8,requests:[.1+.2,.300001],gates:[{...gate,entry:.3}]})
assert.equal(close.L.immediate,1)
assert.ok(close.rows[1].L.waitSeconds>.799)
assert.throws(()=>run([{...gate,entry:1}]))
assert.throws(()=>run([{...gate,transferSeconds:-.1}]))

const rows=[0,0,0,2,3,3,3,3,3,1,0,0,0].map((x,frame)=>({
  frame,root:[frame,0,frame],tip:[x+frame,0,frame]
}))
const test=(marks,data=rows)=>beats({fps:60,marks,rows:data})
const pair=test([3,9])
assert.deepEqual(pair.map(p=>p.peak),[3,9])
assert.deepEqual(pair.map(p=>p.delta[0]),[3,-3])
assert.equal(pair[1].intervalMs,100)
assert.equal(pair[0].speed,90)
assert.equal(test([5])[0].boundary,true)
assert.equal(test([3],rows.map(r=>({...r,tip:r.root})))[0].peak,null)
assert.equal(test([3],rows.map(({frame})=>({frame,tip:[frame*.1,0,0],root:[0,0,0]})))[0].peak,null)
assert.throws(()=>test([3,3]))
assert.throws(()=>test([1]))
assert.throws(()=>test([3],rows.filter(r=>r.frame!==2)))
console.log('Phase coverage and stroke windows OK')
