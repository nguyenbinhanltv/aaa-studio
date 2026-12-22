// HIYUKI's shader lab (the VFX skill's references/shader-lab.md): the skill's bundle.py extracts the GLSL helpers from
// the pinned upstream checkout, view.mjs puts the five trials on HIYUKI's Loi Giang take in a muted headless page.
//   node projects/studio-demo/pipelines/hiyuki-shader-lab/run.mjs <upstream checkout> <new output folder> [20-300 samples]
// Run via tools/test/queued.sh. Benchmark runs need exclusive access.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const dir=fileURLToPath(new URL('.',import.meta.url))
const skill=fileURLToPath(new URL('../../../../.agents/skills/aaa-combat-vfx/scripts/shader-lab/',import.meta.url))
const [source,out,count='0']=process.argv.slice(2)
const n=Number(count)
assert.ok(source&&out&&Number.isInteger(n)&&(n===0||n>=20&&n<=300),'Supply source, fresh folder and optionally 20–300 samples')
assert.ok(process.env.PERF_SLOT!==undefined,'Run via the browser queue')
assert.ok(!n||process.env.LOCK_EXCLUSIVE==='1','For timings use LOCK_EXCLUSIVE=1')
const python=process.platform==='win32'?'python':'python3'
const dependencies=JSON.parse(execFileSync(python,['-I','-B',join(skill,'bundle.py'),source]))
const script=await build({entryPoints:[join(dir,'view.mjs')],bundle:true,format:'esm',write:false})
const files=new Map()
for(const name of ['HIYUKI','katana','saya'])files.set('/'+name+'.glb',readFileSync('public/assets/hiyuki/'+name+'.glb'))
files.set('/motion.bin.gz',readFileSync('projects/studio-demo/content/characters/hiyuki-r1/motion.bin.gz'))
const hashes=Object.fromEntries([...files].map(([name,data])=>[name,createHash('sha256').update(data).digest('hex')]))
assert.ok(hashes['/HIYUKI.glb'].startsWith('06c131c7d3e6')&&hashes['/motion.bin.gz'].startsWith('982116f28e11'),'Recalibrate the shot on the new model or take')
mkdirSync(out)
const save=(name,data)=>writeFileSync(join(out,name),typeof data==='string'||Buffer.isBuffer(data)?data:JSON.stringify(data,null,2)+'\n',{flag:'wx'})
save('dependencies.json',dependencies)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
  await page.route('**/*',r=>{
    const {origin,pathname:p}=new URL(r.request().url())
    if(origin!=='http://127.0.0.1')return r.abort()
    if(p==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'})
    if(p==='/view.js')return r.fulfill({contentType:'text/javascript',body:script.outputFiles[0].text})
    if(files.has(p))return r.fulfill({body:files.get(p)})
    return r.abort()
  })
  await page.goto('http://127.0.0.1/')
  const info=await page.evaluate(async data=>{
    window.lab=await (await import('/view.js')).setup(data,960,540)
    return window.lab.info
  },dependencies.shaders)
  Object.assign(info,{hashes,chrome:browser.version(),revision:dependencies.revision})
  console.log(info.renderer,'GPU timer',info.gpuTimer)
  save('manifest.json',info)
  const capture=async(...a)=>Buffer.from(await page.evaluate(a=>window.lab.capture(...a),a),'base64')
  const snapshots={}
  for(const [id,[hit,start,end,f]] of Object.entries(info.cases)){
    const record=snapshots[id]={}
    const shot=async(label,...args)=>{
      const jpg=await capture(id,...args)
      save(id+'-'+label+'.jpg',jpg)
      record[label]=createHash('sha256').update(jpg).digest('hex')
      return jpg
    }
    const off=await shot('off',-1,f)
    for(const tier of [0,1,2])await shot('q'+tier,tier,f)
    for(let mode=1;mode<=4;mode++)await shot('debug'+mode,2,f,mode)
    await shot('orbit',2,f,0,1.12)
    for(const delta of [-2,-1,1,2])await shot('f'+delta,2,f+delta)
    assert.notEqual(record.q0,record.q2,id+' tier comparison')
    assert.ok(!off.equals(await capture(id,2,f)),id+' invisible')
    assert.equal(record.q2,createHash('sha256').update(await capture(id,2,f)).digest('hex'),id+' seek')
    for(const edge of [hit+start,hit+end]){
      const clean=await capture(id,-1,edge)
      assert.ok(clean.equals(await capture(id,2,edge)),id+' residual at '+edge)
    }
    if(!['vortex','trail'].includes(id))assert.ok(off.equals(await capture(id,2,f,0,0,false)),id+' miss')
    for(let k=hit+start;k<=hit+end;k++){
      const img=await capture(id,2,k)
      save(id+'-frame-'+k+'.jpg',img)
      if(k===f)assert.equal(createHash('sha256').update(img).digest('hex'),record.q2,id+' replay sequence')
    }
    console.log(id,f,'render and replay OK')
  }
  save('shots.json',snapshots)
  save('geometry.json',await page.evaluate(()=>window.lab.geometry()))
  if(n){
    const timing=await page.evaluate(samples=>window.lab.bench(samples),n)
    save('samples.json',timing)
    const stats=[]
    assert.equal(timing.rows.length,n*20)
    if(info.gpuTimer)assert.ok(!timing.disjoint&&!timing.unresolved&&timing.rows.every(r=>r.gpuMs>0),'Incomplete GPU evidence. Inspect samples.json and rerun.')
    for(const id of Object.keys(info.cases))for(const tier of [-1,0,1,2]){
      const rows=timing.rows.filter(r=>r.id===id&&r.tier===tier)
      assert.equal(rows.length,n)
      const summary=key=>{
        const v=rows.map(r=>r[key]).filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b)
        return v.length?{n:v.length,median:(v[(v.length-1)>>1]+v[v.length>>1])*.5,p95:v[Math.ceil(v.length*.95)-1]}:null
      }
      stats.push({id,tier,calls:rows[0].calls,triangles:rows[0].triangles,gpu:summary('gpuMs'),wall:summary('wallMs')})
    }
    save('stats.json',stats)
    console.log('Timing samples',timing.rows.length,'disjoint',timing.disjoint,'unresolved',timing.unresolved)
  }
  assert.equal(errors.length,0,errors.slice(0,3).join('\n'))
  console.log('PASS',out)
}finally{await browser.close()}
