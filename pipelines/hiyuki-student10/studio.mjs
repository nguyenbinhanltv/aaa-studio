// Run after the three approved bakes and mixes. Only motion, socket traces and audio ship.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const out='projects/studio-demo/content/characters/hiyuki-r1/'
mkdirSync(out,{recursive:true})
const loader=new GLTFLoader()
loader.register(()=>({name:'EXT_texture_webp',loadTexture:async()=>new T.Texture()}))
const tracks=[]
const clips=[]
function append(data){
  tracks.push(Buffer.from(data.buffer,data.byteOffset,data.byteLength))
}
for(const id of ['loi-giang','anh-liet','hoa-luan']){
  const {dir,filename,frames,hits,clips:[ [name] ],mix='Loi-Giang.wav'}=await import('../hiyuki-'+id+'/score.mjs')
  const {scene,animations:[clip]}=await loader.parseAsync(Uint8Array.from(readFileSync(dir+filename)).buffer,'')
  if(clip.name!==name || Math.round(clip.duration*60)!==frames)throw Error(name)
  const channels=clip.tracks.map(track=>{
    if(track.times.length!==frames+1||!track.times.every((t,i)=>Math.abs(t*60-i)<.001))throw Error(track.name)
    const size=track.getValueSize(),v=track.values
    const data=v.every((x,i)=>x===v[i%size])?v.subarray(0,size):v
    append(data)
    return [track.name,data.length]
  })
  clips.push({id,name,frames,hits,channels})
  const mixer=new T.AnimationMixer(scene)
  const action=mixer.clipAction(clip).setLoop(T.LoopOnce,1).play()
  const grip=scene.getObjectByName('katana_gripR')
  const pos=n=>scene.getObjectByName(n).getWorldPosition(new T.Vector3())
  const arc=JSON.parse(readFileSync(dir+'arc.json'))
  for(let f=0;f<frames;f++){
    action.time=f/60
    mixer.update(0)
    scene.updateMatrixWorld(true)
    const tip=grip.localToWorld(new T.Vector3(0,.794,0))
    if(tip.distanceTo(new T.Vector3(...arc[f][1]))>.0001)throw Error(name+' tip '+f)
    append(Float32Array.from([...pos('hips'),...pos('katana_gripR'),...tip,...pos('head')]))
  }
  const encode=(source,dest)=>execFileSync('ffmpeg',['-v','error','-y','-i',dir+source,'-c:a','libopus','-b:a','192k',out+dest+'.ogg'])
  encode(mix,id)
  if(id==='hoa-luan')encode('Hoa-Luan-A.wav',id+'-a')
  console.log(name,frames,channels.length)
}
const json=Buffer.from(JSON.stringify(clips))
const header=Buffer.alloc(4+Math.ceil(json.length/4)*4,32)
header.writeUInt32LE(header.length)
json.copy(header,4)
const data=gzipSync(Buffer.concat([header,...tracks]),{level:9})
writeFileSync(out+'motion.bin.gz',data)
console.log(data.length,'bytes')
