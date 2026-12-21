// Quantify a projected segment against an explicit set of opaque blockers.
// WebGL perspective camera. Coordinates and meshes share the same world space.
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'

const finite=v=>v?.isVector3 && v.toArray().every(Number.isFinite)
export function sightline({camera,blockers,start,end,width,height,samples=64,epsilon=1e-5}){
  assert.ok(camera?.isPerspectiveCamera && !camera.isArrayCamera)
  assert.ok(finite(start)&&finite(end)&&start.distanceTo(end)>0)
  assert.ok([width,height,samples].every(n=>Number.isInteger(n)&&n>0))
  assert.ok(Number.isFinite(epsilon)&&epsilon>=0)
  assert.ok(Array.isArray(blockers))
  const opaque=blockers.filter(mesh=>{
    for(let o=mesh;o;o=o.parent)if(!o.visible)return false
    const m=mesh.material
    assert.ok(mesh.isMesh&&m?.isMaterial&&!m.transparent&&!m.alphaTest,'Expected single-material opaque meshes')
    return m.visible
  })
  camera.updateWorldMatrix(true,false)
  const eye=camera.getWorldPosition(new Vector3())
  const a=-start.clone().applyMatrix4(camera.matrixWorldInverse).z
  const b=-end.clone().applyMatrix4(camera.matrixWorldInverse).z
  // Avoid projecting across the eye or silently counting depth clipping as cover.
  if(Math.min(a,b)<camera.near||Math.max(a,b)>camera.far)return {status:'depth-clipped'}
  const u=start.clone().project(camera),v=end.clone().project(camera)
  const lengthPx=Math.hypot((u.x-v.x)*width/2,(u.y-v.y)*height/2)
  assert.ok(Number.isFinite(lengthPx))
  if(lengthPx<1e-8)return {status:'end-on',lengthPx:0}
  const ray=new Raycaster(),direction=new Vector3(),ndc=new Vector3()
  ray.layers.mask=camera.layers.mask
  const states=[]
  for(let i=0;i<samples;i++){
    const s=(i+.5)/samples
    ndc.lerpVectors(u,v,s)
    if(Math.max(Math.abs(ndc.x),Math.abs(ndc.y))>1){
      states.push('outside')
      continue
    }
    // Perspective-correct interpolation. A midpoint on screen generally
    // does not correspond to the 3D midpoint of the weapon.
    const t=s*a/((1-s)*b+s*a)
    direction.lerpVectors(start,end,t).sub(eye)
    const distance=direction.length()
    ray.set(eye,direction.normalize())
    ray.near=camera.near*distance/((1-t)*a+t*b)
    ray.far=distance-epsilon
    states.push(ray.far>ray.near && ray.intersectObjects(opaque,false).length?'blocked':'clear')
  }
  const count=k=>states.filter(s=>s===k).length
  const blocked=count('blocked'),clear=count('clear')
  return {status:'ok',lengthPx,clearPx:lengthPx*clear/samples,blockedPx:lengthPx*blocked/samples,
    outsidePx:lengthPx*count('outside')/samples,blockedFraction:blocked+clear?blocked/(blocked+clear):null,states}
}
