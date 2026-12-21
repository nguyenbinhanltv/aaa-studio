// Node only. Optional pinned checkout and optional matching run directory.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {fragment} from './effects.mjs'
import {cases,sample} from './clock.mjs'

for(const [id,[hit,start,stop,key]] of Object.entries(cases)){
  const attached=['trail','vortex'].includes(id)
  assert.equal(sample(id,key,false).visible,attached)
  assert.equal(sample(id,key,true,true).visible,false)
  assert.equal(sample(id,key).visible,true)
  const frozen=sample(id,key)
  for(const fps of [30,60,120]){
    const step=60/fps
    let starts=0,ends=0,last=false
    for(let f=0;f<260;f+=step){
      const current=sample(id,f)
      if(current.visible!==last)current.visible?starts++:ends++
      if(current.visible)assert.ok(f>hit+start&&f<hit+stop)
      last=current.visible
    }
    assert.deepEqual([starts,ends],[1,1])
    assert.deepEqual(sample(id,key),frozen)
  }
}
assert.throws(()=>sample('missing',1))
assert.throws(()=>sample('trail',NaN))
console.log('30/60/120 Hz clock, miss, interruption and seek OK')

const [source,out,mode]=process.argv.slice(2)
assert.ok(mode===undefined||mode==='--require-gpu','Expected --require-gpu')
const strict=mode==='--require-gpu'
assert.ok(!process.argv.includes('--require-gpu')||strict,'Supply checkout, run folder and --require-gpu')
assert.throws(()=>fragment('test',2,'x'))
assert.throws(()=>fragment('trail',3,'x'))
assert.throws(()=>fragment('vortex',1,''))
if(!source){
  console.log('Shader variant guards passed. Supply the pinned checkout for dependency tests.')
  process.exit(0)
}
const run=(...args)=>spawnSync(process.platform==='win32'?'python':'python3',
  ['-I','-B',fileURLToPath(new URL('bundle.py',import.meta.url)),source,...args],{encoding:'utf8'})
const get=(...names)=>{
  const p=run(...names)
  assert.equal(p.status,0,p.stderr)
  return p.stdout
}
assert.match(run('hash21').stderr,/Unknown/)
assert.match(run('raymarch').stderr,/scene map/)
const curl=get('curlNoise')
assert.equal(curl,get('curlNoise','curlNoise'))
assert.match(curl,/vec2 curlNoise\(/)
assert.match(curl,/vec3 curlNoise\(/)
assert.match(curl,/vec3 gradientNoiseD\(/)
assert.doesNotMatch(curl,/voronoiBorder|fxProbe/)
assert.match(curl,/Copyright \(c\) 2026 gokayfem/)
const data=JSON.parse(get())
assert.equal(new Set(Object.values(data.modules).flat()).size,275)
assert.equal(Object.keys(data.modules).length,25)
const ids=Object.keys(data.shaders)
assert.equal(ids.length,5)
for(const id of ids){
  const variants=[0,1,2].map(q=>fragment(id,q,data.shaders[id]))
  assert.equal(new Set(variants).size,3)
}
console.log('Dependency closure, overloads, missing symbols and module inventory OK')
if(out){
  if(strict)assert.ok(existsSync(join(out,'samples.json')),'No GPU samples')
  const read=file=>JSON.parse(readFileSync(join(out,file),'utf8'))
  const manifest=read('manifest.json'),shots=read('shots.json')
  assert.deepEqual(manifest.cases,cases)
  assert.equal(manifest.revision,data.revision)
  assert.ok(JSON.stringify(read('dependencies.json'))===JSON.stringify(data),'Dependency drift')
  assert.ok(read('geometry.json').maxTrailAdjustmentMm<=25.00001)
  const digest=name=>createHash('sha256').update(readFileSync(join(out,name+'.jpg'))).digest('hex')
  for(const id of ids){
    const [hit,start,stop,key]=manifest.cases[id]
    assert.ok(manifest.hits.includes(hit))
    for(const label of ['off','q0','q1','q2','orbit','debug1','debug2','debug3','debug4']){
      assert.equal(digest(id+'-'+label),shots[id][label])
    }
    for(const delta of [-2,-1,0,1,2]){
      assert.equal(digest(id+'-frame-'+(key+delta)),shots[id][delta?'f'+delta:'q2'])
    }
    const seq=new Set()
    for(let f=hit+start;f<=hit+stop;f++)seq.add(digest(id+'-frame-'+f))
    assert.ok(seq.size>=(stop-start)*.8,id+' frozen sequence')
  }
  console.log('Matched takes, hashes and rewind checks OK')
  if(existsSync(join(out,'samples.json'))){
    const stats=read('stats.json'),{rows,disjoint,unresolved}=read('samples.json')
    if(strict)assert.ok(manifest.gpuTimer&&disjoint===0&&unresolved===0&&rows.every(r=>r.gpuMs>0&&Number.isFinite(r.gpuMs)),'Missing or invalid GPU timing')
    assert.equal(stats.length,ids.length*4)
    const n=rows.length/stats.length
    assert.ok(Number.isInteger(n)&&n>=20)
    for(const id of ids)for(const tier of [-1,0,1,2]){
      const group=rows.filter(r=>r.id===id&&r.tier===tier)
      assert.equal(group.length,n)
      const s=stats.find(r=>r.id===id&&r.tier===tier)
      for(const [name,key] of [['gpu','gpuMs'],['wall','wallMs']]){
        const values=group.map(r=>r[key]).filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b)
        if(!values.length){assert.equal(s[name],null);continue}
        assert.deepEqual(s[name],{n:values.length,median:(values[(values.length-1)>>1]+values[values.length>>1])*.5,p95:values[Math.ceil(values.length*.95)-1]})
      }
    }
    console.log('Verified statistics, GPU samples',rows.filter(x=>x.gpuMs>0).length,'/',rows.length,{disjoint,unresolved})
  }
}
