// Shared local-only loader for the HIYUKI animation studies. Run in a dedicated Node process.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {fitCollar,fitGrip} from '../../projects/studio-demo/content/characters/hiyuki-katana/fit.ts'
import {motion} from '../../projects/studio-demo/content/characters/hiyuki-r1/motion.ts'

export async function studyInput(){
  const sha=b=>createHash('sha256').update(b).digest('hex')
  const base='projects/studio-demo/content/characters/'
  const glb=readFileSync('public/assets/hiyuki/HIYUKI.glb')
  const r1=readFileSync(base+'hiyuki-r1/motion.bin.gz')
  const acting=readFileSync(base+'hiyuki-performance/acting.json.gz')
  const gait=readFileSync(base+'hiyuki-performance/gait.json.gz')
  const report={model:sha(glb),motion:sha(r1),acting:sha(acting),gait:sha(gait),clips:{}}
  const parse=bytes=>JSON.parse(gunzipSync(bytes))
  const walk=parse(acting).find(t=>t.clip.name==='walk')
  const takes=parse(gait).map(({clip,travel,weights})=>{
    if(clip.name==='walk'){
      const hips=clip.tracks[0]
      assert.equal(hips.name,'hips.position')
      clip.tracks=walk.clip.tracks.map(t=>t.name===hips.name?hips:t)
    }
    // Like performances(), give each stripped JSON clip its own mixer cache key.
    const action=T.AnimationClip.parse({...clip,uuid:T.MathUtils.generateUUID()})
    assert.equal(travel.length,Math.round(action.duration*60)+1)
    return {clip:action,travel,weights}
  })
  // Use the actual R1 decoder in this offline Node process only.
  const previous=globalThis.fetch
  try{
    globalThis.fetch=async url=>{
      assert.ok(url.protocol==='file:'&&url.pathname.endsWith('/hiyuki-r1/motion.bin.gz'))
      return new Response(r1)
    }
    for(const take of await motion()){
      fitGrip(take.clip,true)
      takes.push(take)
    }
  }finally{globalThis.fetch=previous}

  const loader=new GLTFLoader()
  loader.register(()=>({name:'EXT_texture_webp',loadTexture:async()=>new T.Texture()}))
  const {scene}=await loader.parseAsync(Uint8Array.from(glb).buffer,'')
  fitCollar(scene)
  return {scene,takes,report}
}
