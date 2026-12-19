// Compare worker-equivalent synthesis on one machine. No audio device, no Vite server.
import {build} from 'esbuild'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const out=resolve('work/audio-plan/benchmark')
const ref=process.argv[2]||'6f0452c'
for(const file of ['audio/combatAudioSlots','audio/dsp','audio/sfxSynth','studio/hiyuki-katana/sfx-cues','studio/hiyuki-katana/timing']){
  const path=join(out,'old',file+'.ts')
  mkdirSync(join(path,'..'),{recursive:true})
  writeFileSync(path,execFileSync('git',['show',ref+':src/'+file+'.ts']))
}
const jobs={}
for(const name of ['old','current']){
  const outfile=join(out,name+'.mjs')
  await build({bundle:true,format:'esm',platform:'node',outfile,stdin:{resolveDir:name==='old'?join(out,'old'):resolve('src'),contents:`
    export {synthJobs} from './audio/sfxSynth'
    export {CUES} from './studio/hiyuki-katana/sfx-cues'
    export {render} from './audio/dsp'
  `}})
  const {synthJobs,CUES,render}=await import(pathToFileURL(outfile))
  jobs[name]=()=>{
    let bytes=0
    function count(p){ bytes+=p.l.byteLength+p.r.byteLength }
    const start=performance.now()
    const cpu=process.cpuUsage()
    for(const m of synthJobs(48000)){
      if(m.kind==='sfx')m.variants.forEach(count)
      if(m.kind==='extra')count(m.pcm)
    }
    const combatMs=Math.round(performance.now()-start)
    const combatCpu=process.cpuUsage(cpu)
    const combatBytes=bytes
    bytes=0
    const t=performance.now()
    for(const c of CUES)count(render(c.sec,c.make,c.o))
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
