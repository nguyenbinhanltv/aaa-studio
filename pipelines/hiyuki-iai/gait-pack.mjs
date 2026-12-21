// Package the approved samples without rewriting the source performances.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {AnimationClip} from 'three'

const folder=process.argv[2]
const dest='projects/studio-demo/content/characters/hiyuki-performance'
const read=name=>JSON.parse(gunzipSync(readFileSync(join(folder,name+'.json.gz'))))
const report=JSON.parse(readFileSync(join(folder,'report.json')))
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
assert.equal(report.performance,hash(join(dest,'acting.json.gz')))
assert.equal(report.model,hash('public/assets/hiyuki/HIYUKI.glb'))
const takes=[]
for(const [source,name,label] of [
  ['walk-study','walk','Đi bộ'],
  ['jog','jog','Chạy nhẹ'],
  ['mix','walk_jog','Đi bộ → Chạy nhẹ → Đi bộ']
]){
  const {clip,weights,travel}=read(source)
  assert.equal(travel.length,Math.round(clip.duration*60)+1)
  assert.ok(travel.every((z,i)=>Number.isFinite(z) && (i?z>travel[i-1]:z===0)))
  assert.ok(AnimationClip.parse(clip).validate())
  const channels=clip.tracks
  if(name==='walk'){
    const original=read('walk')
    const protectedTracks=c=>c.tracks.filter(t=>t.name!=='hips.position')
    assert.deepEqual(protectedTracks(clip),protectedTracks(original.clip))
    assert.deepEqual(weights,original.weights)
    clip.tracks=channels.filter(t=>t.name==='hips.position')
    assert.equal(clip.tracks.length,1)
  }
  // Track arrays have already been baked as Float32. Nine significant digits
  // round-trip their exact binary values. Keep travel and face samples intact.
  for(const track of clip.tracks)for(const field of ['times','values']){
    const values=track[field]
    const compact=values.map(x=>Number(x.toPrecision(9)))
    assert.deepEqual(Float32Array.from(compact),Float32Array.from(values))
    track[field]=compact
  }
  delete clip.uuid
  clip.name=name
  takes.push({clip,label,group:'Di chuyển',loop:false,weights,travel})
}
const bytes=gzipSync(JSON.stringify(takes),{level:9})
writeFileSync(join(dest,'gait.json.gz'),bytes)
console.log('HIYUKI gait',bytes.length,'bytes')
