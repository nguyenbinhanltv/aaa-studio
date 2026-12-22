// Compare worker-equivalent synthesis on one machine. No audio device, no Vite server.
import {reference} from './reference.mjs'
import {build} from 'esbuild'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const out=resolve('work/audio-plan/benchmark')
const ref=process.argv[2]||'62b02b3'
const stock=readFileSync('projects/studio-demo/content/audio/foley-bank.wav')
const bank=new Int16Array(Uint8Array.from(stock.subarray(44)).buffer)
const {pcm}=reference(ref,join(out,'old/audio'),['combatAudioSlots.ts','dsp.ts','sfxSynth.ts'])
const priorBank=pcm?new Int16Array(Uint8Array.from(pcm).buffer):null
const tree=execFileSync('git',['ls-tree','-d','--name-only',ref,'apps/studio'],{encoding:'utf8'}).trim()
for(const file of ['studio/hiyuki-katana/sfx-cues','studio/hiyuki-katana/timing']){
  const path=join(out,'old',file+'.ts')
  mkdirSync(join(path,'..'),{recursive:true})
  writeFileSync(path,execFileSync('git',['show',ref+(tree?':apps/':':src/')+file+'.ts']))
}
const jobs={}
for(const name of ['old','current']){
  const outfile=join(out,name+'.mjs')
  const audio=name==='old'?'./audio':'./packages/audio'
  const studio=name==='old'?'./studio':'./projects/studio-demo/content/characters'
  const synth=name==='old'?audio:'./projects/studio-demo/content/audio'
  const recordings=name==='old'?audio:'./projects/studio-demo/runtime/audio'
  await build({bundle:true,format:'esm',platform:'node',outfile,stdin:{resolveDir:name==='old'?join(out,'old'):resolve('.'),contents:`
    export {synthJobs} from '${synth}/sfxSynth'
    export {CUES} from '${studio}/hiyuki-katana/sfx-cues'
    export {render} from '${audio}/dsp'
    ${name==='current'||priorBank?"export {mixFoley} from '"+recordings+"/recordings'":""}
  `}})
  const {synthJobs,CUES,render,mixFoley}=await import(pathToFileURL(outfile))
  const samples=name==='current'?bank:priorBank
  jobs[name]=()=>{
    let bytes=0
    function count(p){ bytes+=p.l.byteLength+p.r.byteLength }
    const start=performance.now()
    const cpu=process.cpuUsage()
    for(const m of synthJobs(48000, Date.now, samples)){
      if(m.kind==='sfx')m.variants.forEach(count)
      if(m.kind==='extra')count(m.pcm)
    }
    const combatMs=Math.round(performance.now()-start)
    const combatCpu=process.cpuUsage(cpu)
    const combatBytes=bytes
    bytes=0
    const t=performance.now()
    for(const c of CUES){
      const pcm=render(c.sec,c.make,c.o)
      count(mixFoley?mixFoley(pcm,samples,c.id):pcm)
    }
    return {combatMs,cpuMs:Math.round((combatCpu.user+combatCpu.system)/1000),combatBytes,iaiMs:Math.round(performance.now()-t),iaiBytes:bytes}
  }
}
const results=[]
for(let i=0;i<5;i++)for(const version of i%2?['current','old']:['old','current']){
  const row={i,version,...jobs[version]()}
  console.log(version,row.combatMs,row.cpuMs,row.iaiMs)
  results.push(row)
}
writeFileSync(join(out,'results.json'),JSON.stringify(results,null,2))
for(const key of ['combatMs','iaiMs','combatBytes','iaiBytes']){
  const median=v=>results.filter(r=>r.version===v).map(r=>r[key]).sort((a,b)=>a-b)[2]
  const ratio=median('current')/median('old')
  console.log(key,median('old'),median('current'),ratio.toFixed(3))
  assert(ratio<=(key.endsWith('Ms')?1.15:1.2),key+' exceeded budget')
}
