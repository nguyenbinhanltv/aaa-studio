// Extract only the changing animation channels, sword sockets and final mixes.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const loader = new GLTFLoader()
loader.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new T.Texture() }))
for (const [id, take, title, file, mix, labels] of [
  ['lightning','r3','Lôi Trảm','Lightning','hiyuki-lightning',['Khai kiếm','Liên trảm','Bật cao','Giáng lôi']],
  ['water','r2','Thủy Trảm','Water','mix',['Dẫn nước','Quét thấp','Lướt kép','Thủy trụ','Thu kiếm']],
]) {
  const root = 'work/hiyuki-' + id + '/' + take + '/'
  const out = 'projects/studio-demo/content/characters/hiyuki-twin/' + id
  const { hits } = await import('../hiyuki-' + id + '/score.mjs')
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(readFileSync(root+'Hiyuki-'+file+'.glb')).buffer, '')
  const [full] = animations
  const frames = Math.round(full.duration * 60)
  const data = []
  const channels = full.tracks.map(t => {
    assert.equal(t.times.length, frames+1)
    assert(t.times.every((x,i) => Math.abs(x*60-i)<.001))
    const size = t.getValueSize()
    const values = t.values
    const b = values.every((x,i) => x===values[i%size]) ? values.subarray(0,size) : values
    data.push(Buffer.from(b.buffer,b.byteOffset,b.byteLength))
    return [t.name,b.length]
  })
  let end = 0
  const parts = animations.map((clip,i) => {
    const start = i <= 1 ? 0 : end
    end = start + Math.round(clip.duration*60)
    return { name:clip.name, start, end, label:i ? labels[i-1] : title }
  })
  assert.equal(parts.length, labels.length+1)
  assert.equal(end, frames)
  const mixer = new T.AnimationMixer(scene)
  const action = mixer.clipAction(full).setLoop(T.LoopOnce,1).play()
  action.clampWhenFinished = true
  const grip = scene.getObjectByName('katana_gripR')
  const V = (...a) => new T.Vector3(...a)
  const arc = []
  for(let f=0;f<=frames;f++) {
    action.time = f/60
    mixer.update(0)
    scene.updateMatrixWorld(true)
    arc.push(...grip.getWorldPosition(V()))
    if(id==='water') arc.push(...grip.localToWorld(V(-.00025947,.7942165,-.1604652)), ...grip.localToWorld(V(0,.397,-.055)))
    else arc.push(...grip.localToWorld(V(0,.794,0)))
  }
  const points = arc.length / (3*(frames+1))
  const json = Buffer.from(JSON.stringify({parts, hits, channels, points}))
  const header = Buffer.alloc(4+4*Math.ceil(json.length/4), 32)
  header.writeUInt32LE(header.length)
  json.copy(header,4)
  const zipped = gzipSync(Buffer.concat([header,...data,Buffer.from(Float32Array.from(arc).buffer)]),{level:9})
  writeFileSync(out+'.bin.gz',zipped)
  execFileSync('ffmpeg',['-v','error','-y','-i',root+'audio/'+mix+'.wav','-c:a','libopus','-b:a','192k',out+'.ogg'])
  console.log(title, parts, zipped.length)
}
