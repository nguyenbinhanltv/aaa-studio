// Offline verification of na-bey/gait-motion 0.1.0. No BVH or source assets bundled.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Vector3 } from 'three'
import { BVHLoader } from 'three/addons/loaders/BVHLoader.js'

const counts = {walk:32, run:20, mix:396}
export function ranges(indices) {
  const out = []
  for (const i of indices) {
    if (out.at(-1)?.[1] === i-1) out.at(-1)[1] = i
    else out.push([i,i])
  }
  return out
}

export function readReference(mode, bvh, csv) {
  const n = counts[mode]
  const [header,...data] = csv.trim().split(/\r?\n/)
  assert.equal(header,'frame0,cycles,upper_run,lower_run,left_knee_deg,right_knee_deg,left_lowest_cm,right_lowest_cm')
  assert.equal(data.length,n,'CSV frame count')
  const motion = bvh.trim().split(/\bMOTION\s+/)[1].split(/\r?\n/)
  assert.equal(motion.length,n+2,'BVH frame count')
  assert.equal(+motion[0].split(':')[1],n)
  assert.ok(Math.abs(+motion[1].split(':')[1]-1/30)<1e-7,'30 Hz required')
  for (const line of motion.slice(2)) {
    const values = line.trim().split(/\s+/).map(Number)
    assert.ok(values.length===84 && values.every(Number.isFinite),'BVH channels')
  }
  const {clip,skeleton} = new BVHLoader().parse(bvh)
  const root = skeleton.bones[0]
  const tracks = clip.tracks.map(track=>{
    const k = track.name.lastIndexOf('.')
    const node = root.getObjectByName(track.name.slice(0,k))
    return [node[track.name.slice(k+1)],track.values]
  })
  const points = (name,x=0,y=0,z=0)=>new Vector3(x,y,z).applyMatrix4(root.getObjectByName(name).matrixWorld)
  let prev = -1
  const rows = data.map((line,i)=>{
    const fields = line.split(',')
    const values = fields.map(Number)
    assert.ok(values.length===8 && fields.every(f=>f.trim()) && values.every(Number.isFinite),'CSV values')
    const [index,p,u,l] = values
    assert.ok(i===index && p>prev && u>=0 && u<=1 && l>=0 && l<=1,'CSV phase or index')
    prev = p
    for (const [target,array] of tracks) target.fromArray(array,i*(target.isQuaternion?4:3))
    root.updateMatrixWorld(true)
    const feet = ['.L','.R'].map((s,j)=>{
      const hip = points('thigh'+s), knee = points('shin'+s), ankle = points('foot'+s)
      const ball = points('toe'+s)
      const angle = 180-hip.sub(knee).angleTo(ankle.sub(knee))*180/Math.PI
      const low = Math.min(points('foot'+s,0,-9,-6).y,ball.y,points('toe'+s,0,0,8).y)
      assert.ok(Math.abs(angle-values[4+j])<.001 && Math.abs(low-values[6+j])<.0001 && low>-.0001,
        mode+' BVH/CSV mismatch '+s+' F'+i)
      return {down:low<.001,angle,ballXmm:ball.x*10}
    })
    return {p,u,l,feet}
  })
  const when = fn=>ranges(rows.flatMap((r,i)=>fn(r)?[i]:[]))
  const double = when(r=>r.feet.every(f=>f.down))
  const flight = when(r=>r.feet.every(f=>!f.down))
  const blend = when(r=>r.l>0 && r.l<1)
  const knees = rows.map(r=>r.feet[0].angle)
  const peak = knees.indexOf(Math.max(...knees))
  const result = {samples:n,double,flight,blend,peak}
  if (mode==='mix') {
    assert.deepEqual(blend,[[147,153],[290,295]])
    assert.ok(rows[143].u>0 && rows[143].l===0 && rows[150].u>rows[150].l)
    for (const {l,feet} of rows) if (l>0 && l<1) assert.ok(feet[1].down,'lost right support')
  } else {
    const walk = mode==='walk'
    for (const [i,r] of rows.entries()) {
      assert.ok(Math.abs(r.p-i/n)<1e-6)
      r.feet.forEach((f,j)=>assert.equal(f.down,(i+j*n/2)%n<=(walk?19:7),'wrong foot or lost flight'))
    }
    assert.equal(peak,walk?22:13)
    if (walk) {
      result.lateralMm = rows[4].feet[0].ballXmm-rows[10].feet[0].ballXmm
      assert.ok(Math.abs(result.lateralMm-16.166)<.01,'wrong axis or units')
    }
  }
  return result
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2]
  assert.ok(dir,'Pass the directory containing the three BVH/CSV pairs')
  for (const mode of Object.keys(counts)) {
    const read = ext=>readFileSync(join(dir,mode+'.'+ext),'utf8')
    console.log(mode,readReference(mode,read('bvh'),read('csv')))
  }
}
