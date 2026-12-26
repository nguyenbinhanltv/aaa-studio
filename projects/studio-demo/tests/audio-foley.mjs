// Exercise the real PCM mixer and loader without a sound device or remote request.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {runInNewContext} from 'node:vm'

const {outputFiles}=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export * from './projects/studio-demo/runtime/audio/recordings'
    export {synthSfx,synthExtra} from './projects/studio-demo/content/audio/sfxSynth'
    export {render} from './packages/audio/dsp'
    export {CUES} from './projects/studio-demo/content/characters/hiyuki-katana/sfx-cues'
  `},bundle:true,write:false,globalName:'lib',format:'iife',logLevel:'silent',
})
const bytes=Uint8Array.from(readFileSync('projects/studio-demo/content/audio/foley-bank.wav')).buffer
for(const kind of ['success','timeout','missing','corrupt']){
  let requests=0
  const env={
    URL:class {}, AbortController, console:{warn(){}}, clearTimeout,
    setTimeout:fn=>setTimeout(fn,10),
    fetch:async (_,opts)=>{
      requests++
      if(kind==='timeout')return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('timeout'))))
      if(kind==='missing')return {ok:false,status:404}
      return {ok:true,arrayBuffer:async()=>kind==='corrupt'?bytes.slice(0,100):bytes}
    },
  }
  runInNewContext(outputFiles[0].text,env)
  const {loadBank,mixFoley,synthSfx,synthExtra,CUES,render}=env.lib
  const [bank,again]=await Promise.all([loadBank(),loadBank()])
  assert.equal(requests,1)
  assert.equal(bank,again)
  assert.equal(!!bank,kind==='success')
  function check(pcm,id) {
    const before=pcm.l.slice()
    const {l,r}=mixFoley(pcm,bank,id)
    assert.equal(l.length,r.length)
    let energy=0,delta=0
    for(let i=0;i<l.length;i++){
      energy+=l[i]**2+r[i]**2
      delta+=(l[i]-before[i])**2
      assert(Math.abs(l[i])<=1 && Math.abs(r[i])<=1)
    }
    assert(energy>0)
    if(kind==='success')assert(delta/energy>.05,id+' has too little recorded content')
    else assert.equal(delta,0)
  }
  for(const id of ['sfx_dodge_whoosh','sfx_hit_heavy','sfx_hit_light','sfx_parry_clang']){
    check(synthSfx(id,0),id)
  }
  check(synthExtra('step'),'step')
  for(const c of CUES.filter(c=>['iai-draw','cut2-air','crystal','space-cut-3'].includes(c.id))){
    check(render(c.sec,c.make,c.o),c.id)
  }
  console.log(kind,'passed')
}
