// node projects/studio-demo/pipelines/hiyuki-iai/contact-visibility.mjs work/<contact-study-dir> [R1 capture review.json]
import {contactRig} from './contact-study.mjs'
import {surface} from '../../../../.agents/skills/aaa-combat-animation/scripts/surface-crossings.mjs'
import * as T from 'three'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'

const out=resolve(process.argv[2])
assert.equal(resolve(out,'..'),resolve('work'))
const info=JSON.parse(readFileSync(join(out,'contact.json')))
const {start,scan,report,scene,meshes}=await contactRig()
for(const key of ['model','motion','acting','gait'])assert.equal(info[key],report[key])
const fixedHair=[]
scene.traverse(m=>{
  if(m.isSkinnedMesh&&m.parent.name==='Hair')fixedHair.push(surface(m))
})
assert.equal(fixedHair.length,2)
const blockers=[...Object.values(meshes),...fixedHair]

// Conservative double-sided opaque model. Check sample points within each
// crossing independently. A clear ray does not establish a visible pixel.
const ray=new T.Ray(),point=new T.Vector3()
function blocked(node,limit){
  if(!ray.intersectsBox(node.bounds))return false
  if(!node.faces)return blocked(node.left,limit)||blocked(node.right,limit)
  for(const face of node.faces){
    if(ray.intersectTriangle(...face.p,false,point)&&point.distanceTo(ray.origin)<limit)return true
  }
  return false
}

const results=[]
function inspect(id,f,group,view,camera,steps){
  const s={id,f,group,view,steps,mm:0,clearMm:0,outsideMm:0}
  const eye=new T.Vector3().setFromMatrixPosition(camera.matrixWorld)
  const projection=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  scan(h=>{
    if(!h.a.distal||h.group!==group)return
    s.mm+=h.mm
    for(let i=0;i<steps;i++){
      const v=h.from.clone().lerp(h.to,(i+.5)/steps)
      const p=v.clone().applyMatrix4(projection)
      if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>1){
        s.outsideMm+=h.mm/steps
        continue
      }
      ray.set(eye,v.sub(eye))
      const limit=ray.direction.length()-1e-5
      ray.direction.normalize()
      if(!blockers.some(b=>blocked(b.root,limit)))s.clearMm+=h.mm/steps
    }
  },info.epsilonM)
  results.push(s)
}

const pose=start('jog')
for(const f of [82,86,87.5,90]){
  pose(f)
  for(const b of fixedHair)b.update()
  // Reproduce the two pilot cameras from gait-view.mjs.
  for(const [view,yaw,y,z] of [['front',.19,1.04,0],['side',Math.PI/2,1,-.32]]){
    const cam=new T.PerspectiveCamera(24,640/720,.02,35)
    cam.position.set(5.15*Math.sin(yaw),y,5.15*Math.cos(yaw)+z)
    cam.lookAt(0,.83,z)
    cam.updateMatrixWorld()
    for(const n of [1,3])inspect('jog',f,'hairCloth',view,cam,n)
  }
}

if(process.argv[3]){
  const capture=JSON.parse(readFileSync(process.argv[3]))
  for(const k of ['model','motion'])assert.equal(capture[k],report[k])
  const pose=start('hoa-luan')
  for(const f of [67,68,70]){
    pose(f)
    for(const b of fixedHair)b.update()
    for(const view of ['hoa-film','hoa-wide']){
      const frame=capture.views[view].frames.find(r=>r.frame===f)
      assert.ok(frame)
      const cam=new T.PerspectiveCamera()
      cam.projectionMatrix.fromArray(frame.projection)
      cam.matrixWorld.fromArray(frame.camera)
      const unproject=cam.matrixWorld.clone().multiply(cam.projectionMatrix.clone().invert())
      const pos=p=>new T.Vector3(...p)
      const hips=frame.points.hips
      const offset=pos(hips.ndc).applyMatrix4(unproject).sub(pos(hips.stage))
      for(const k of ['hips','head','upper_armL','upper_armR']){
        const ref=scene.getObjectByName(k).getWorldPosition(new T.Vector3())
        assert.ok(ref.distanceTo(pos(frame.points[k].ndc).applyMatrix4(unproject).sub(offset))<1e-4)
      }
      cam.matrixWorld.setPosition(new T.Vector3().setFromMatrixPosition(cam.matrixWorld).sub(offset))
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
      for(const n of [1,3])inspect('hoa-luan',f,'cloth',view,cam,n)
    }
  }
}
for(const r of results)console.log(r.view,r.f,r.steps,r.clearMm.toFixed(2),r.mm.toFixed(2),r.outsideMm.toFixed(2))
writeFileSync(join(out,'visibility.json'),JSON.stringify(results,null,2))
