// Node only. HIYUKI's trial windows (clock.mjs) at 30/60/120 Hz; with the pinned upstream checkout and a run folder of
// run.mjs, the run's hashes, rewinds and timing. The skill's own test (bundle.py, the materials) runs first.
//   node projects/studio-demo/pipelines/hiyuki-shader-lab/test.mjs [checkout [run folder [--require-gpu]]]
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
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
const skillTest=spawnSync(process.execPath,[fileURLToPath(new URL('../../../../.agents/skills/aaa-combat-vfx/scripts/shader-lab/test.mjs',import.meta.url)),...(source?[source]:[])],{stdio:'inherit'})
assert.equal(skillTest.status,0,'the skill\'s shader-lab test failed')
if(!source)process.exit(0)
const bundle=spawnSync(process.platform==='win32'?'python':'python3',
  ['-I','-B',fileURLToPath(new URL('../../../../.agents/skills/aaa-combat-vfx/scripts/shader-lab/bundle.py',import.meta.url)),source],{encoding:'utf8'})
assert.equal(bundle.status,0,bundle.stderr)
const data=JSON.parse(bundle.stdout)
const ids=Object.keys(data.shaders)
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
